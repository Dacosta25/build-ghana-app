const express = require("express");
const mongoose = require("mongoose");

const Project = require("../models/Project");
const Worker = require("../models/Worker");
const Diaspora = require("../models/Diaspora");
const upload = require("../middleware/upload");

const {
  protect,
  requireRole,
  requireApproved,
} = require("../middleware/authMiddleware");

const {
  sendEmail,
} = require("../services/emailService");

const {
  createAuditLog,
} = require("../services/auditService");

const router = express.Router();

const adminOnly = [
  protect,
  requireRole("admin"),
];

const approvedClientOnly = [
  protect,
  requireRole("client"),
  requireApproved,
];

const approvedWorkerOnly = [
  protect,
  requireRole("worker"),
  requireApproved,
];

const projectPopulation = [
  {
    path: "client",
    select: "fullName email phone country city status",
  },
  {
    path: "assignedWorkers",
    select: "fullName email phone profession yearsOfExperience region city",
  },
  {
    path: "workerResponses.worker",
    select: "fullName email phone profession region city",
  },
  {
    path: "commission.payments.recordedBy",
    select: "fullName email",
  },
];

const populateProject = async (project) => {
  for (const population of projectPopulation) {
    await project.populate(population);
  }

  return project;
};

const sendNotificationEmail = async ({
  to,
  subject,
  html,
  context,
}) => {
  if (!to) {
    console.warn(`${context}: no recipient email address`);
    return null;
  }

  try {
    const result = await sendEmail({
      to: to.trim().toLowerCase(),
      subject,
      html,
    });

    console.log(`${context} email accepted:`, result);
    return result;
  } catch (error) {
    console.error(
      `${context} completed, but email failed:`,
      error.message
    );
    throw error;
  }
};

const safeSendNotificationEmail = async (options) => {
  try {
    return await sendNotificationEmail(options);
  } catch {
    return null;
  }
};

const basicEmail = ({ heading, colour, greeting, content }) => `
  <div style="max-width:600px;margin:0 auto;padding:24px;font-family:Arial,sans-serif;line-height:1.6;color:#1f2937;">
    <h1 style="color:${colour};">${heading}</h1>
    <p>${greeting}</p>
    ${content}
    <p>Regards,<br /><strong>GoBuild Ghana</strong></p>
  </div>
`;

/* ADMIN: Create project */
router.post(
  "/",
  ...adminOnly,
  async (req, res) => {
    try {
      const {
        projectName,
        client,
        projectLocation,
        projectType,
        budget,
        commissionRate,
        startDate,
        expectedEndDate,
        notes,
      } = req.body;

      const cleanProjectName = projectName?.trim();
      const cleanLocation = projectLocation?.trim();
      const cleanProjectType = projectType?.trim();
      const numericBudget = Number(budget);
      const numericCommissionRate = Number(commissionRate || 5);

      if (!cleanProjectName) {
        return res.status(400).json({ message: "Project name is required" });
      }

      if (!client || !mongoose.isValidObjectId(client)) {
        return res.status(400).json({
          message: "A valid client must be assigned",
        });
      }

 const selectedClient =
  await Diaspora.findOne({
    _id: client,
    role: "client",
  }).select(
    "_id fullName email status"
  );

if (!selectedClient) {
  return res.status(404).json({
    message:
      "The selected client no longer exists. Refresh the client list and select a valid client.",
  });
}

if (
  selectedClient.status !==
  "Approved"
) {
  return res.status(400).json({
    message:
      "Projects can only be created for approved clients.",
  });
}

      if (!cleanLocation) {
        return res.status(400).json({ message: "Project location is required" });
      }

      if (!cleanProjectType) {
        return res.status(400).json({ message: "Project type is required" });
      }

      if (!Number.isFinite(numericBudget) || numericBudget < 0) {
        return res.status(400).json({ message: "Project budget must be valid" });
      }

      if (
        !Number.isFinite(numericCommissionRate) ||
        numericCommissionRate < 5 ||
        numericCommissionRate > 10
      ) {
        return res.status(400).json({
          message: "Commission rate must be between 5% and 10%",
        });
      }

      const commissionAmount = Number(
        (numericBudget * (numericCommissionRate / 100)).toFixed(2)
      );

      const project = await Project.create({
        projectName: cleanProjectName,
        client: selectedClient._id,
        projectLocation: cleanLocation,
        projectType: cleanProjectType,
        budget: numericBudget,
        commission: {
          rate: numericCommissionRate,
          basisAmount: numericBudget,
          totalAmount: commissionAmount,
          paidAmount: 0,
          outstandingAmount: commissionAmount,
          status: commissionAmount > 0 ? "Pending" : "Paid",
          payments: [],
          calculatedAt: new Date(),
          fullyPaidAt: commissionAmount === 0 ? new Date() : null,
        },
        startDate: startDate || null,
        expectedEndDate: expectedEndDate || null,
        notes: notes?.trim() || "",
        notifications: [
          { message: `Project created: ${cleanProjectName}` },
          {
            message: `Project commission calculated at ${numericCommissionRate}%`,
          },
        ],
      });

      await populateProject(project);

      if (project.client?.email) {
        await safeSendNotificationEmail({
          to: project.client.email,
          subject: `Your GoBuild project has been created: ${project.projectName}`,
          context: "Project creation",
          html: basicEmail({
            heading: "Your project has been created",
            colour: "#2563eb",
            greeting: `Hello ${project.client.fullName},`,
            content: `
              <p>Your new project has been created on the GoBuild Ghana platform.</p>
              <div style="margin:24px 0;padding:16px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;">
                <p><strong>Project:</strong> ${project.projectName}</p>
                <p><strong>Type:</strong> ${project.projectType}</p>
                <p><strong>Location:</strong> ${project.projectLocation}</p>
                <p><strong>Budget:</strong> ₵${numericBudget.toLocaleString()}</p>
                <p><strong>Commission rate:</strong> ${numericCommissionRate}%</p>
                <p><strong>Commission:</strong> ₵${commissionAmount.toLocaleString()}</p>
              </div>
            `,
          }),
        });
      }

      return res.status(201).json(project);
    } catch (error) {
      console.error("Create project error:", error);

      if (error.name === "ValidationError") {
        return res.status(400).json({
          message: Object.values(error.errors)
            .map((validationError) => validationError.message)
            .join(", "),
        });
      }

      return res.status(500).json({ message: "Unable to create project" });
    }
  }
);

/* ADMIN: Get all projects */
router.get(
  "/",
  ...adminOnly,
  async (req, res) => {
    try {
      const projects = await Project.find()
        .populate(projectPopulation)
        .sort({ createdAt: -1 });

      return res.status(200).json(projects);
    } catch (error) {
      console.error("Get all projects error:", error);
      return res.status(500).json({ message: "Unable to retrieve projects" });
    }
  }
);

/* CLIENT: Get authenticated client's projects */
router.get(
  "/client/my-projects",
  ...approvedClientOnly,
  async (req, res) => {
    try {
      const clientId =
        req.user?.id;

      if (
        !mongoose.isValidObjectId(
          clientId
        )
      ) {
        return res.status(401).json({
          success: false,
          message:
            "Invalid client authentication token",
        });
      }

      const projects =
        await Project.find({
          client: clientId,
        })
          .populate(
            "client",
            "fullName email phone country city status"
          )
          .populate(
            "assignedWorkers",
            "fullName profession region city"
          )
          .sort({
            createdAt: -1,
          });

      return res.status(200).json({
        success: true,
        projects,
      });
    } catch (error) {
      console.error(
        "Get client projects error:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Unable to retrieve your projects",
      });
    }
  }
);

/* CLIENT: Get authenticated client's projects */
router.get(
  "/client/my-projects",
  ...approvedClientOnly,
  async (req, res) => {
    try {
      const clientId =
        req.user?.id ||
        req.user?._id;

      console.log(
        "Client project lookup:",
        {
          clientId:
            clientId?.toString(),

          email:
            req.user?.email,

          role:
            req.user?.role,
        }
      );

      if (
        !mongoose.isValidObjectId(
          clientId
        )
      ) {
        return res.status(401).json({
          success: false,
          message:
            "Invalid client authentication token",
        });
      }

      /*
       * Temporary diagnostic query.
       * This displays each project's client association
       * without exposing the information to the browser.
       */
      const projectAssociations =
        await Project.find({})
          .select(
            "_id projectName client assignedWorkers"
          )
          .lean();

      console.log(
        "Stored project associations:",
        projectAssociations.map(
          (project) => ({
            projectId:
              project._id?.toString(),

            projectName:
              project.projectName,

            clientId:
              project.client?.toString() ||
              null,

            assignedWorkerCount:
              Array.isArray(
                project.assignedWorkers
              )
                ? project
                    .assignedWorkers
                    .length
                : 0,
          })
        )
      );

      const projects =
        await Project.find({
          client:
            new mongoose.Types.ObjectId(
              clientId
            ),
        })
          .populate(
            "client",
            "fullName email phone country city status"
          )
          .populate(
            "assignedWorkers",
            "fullName email phone profession yearsOfExperience region city status"
          )
          .populate(
            "workerResponses.worker",
            "fullName profession region city"
          )
          .sort({
            createdAt: -1,
          });

      console.log(
        "Client projects found:",
        {
          clientId:
            clientId.toString(),

          count:
            projects.length,
        }
      );

      return res.status(200).json({
        success: true,
        projects,
      });
    } catch (error) {
      console.error(
        "Get client projects error:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Unable to retrieve your projects",
      });
    }
  }
);

/* WORKER: Get assigned projects */
router.get(
  "/worker/my-projects",
  ...approvedWorkerOnly,
  async (req, res) => {
    try {
      const workerId =
        req.user?.id;

      if (
        !mongoose.isValidObjectId(
          workerId
        )
      ) {
        return res.status(401).json({
          success: false,
          message:
            "Invalid worker authentication token",
        });
      }

      const projects =
        await Project.find({
          assignedWorkers:
            workerId,
        })
          .populate(
            "client",
            "fullName country city"
          )
          .populate(
            "assignedWorkers",
            "fullName profession region city"
          )
          .lean();

      const workerProjects =
        projects.map((project) => {
          const workerResponse = (
            project.workerResponses ||
            []
          ).find((response) => {
            const responseWorkerId =
              response.worker?._id ||
              response.worker;

            return (
              responseWorkerId?.toString() ===
              workerId.toString()
            );
          });

          return {
            ...project,

            assignmentStatus:
              workerResponse?.status ||
              "Pending",

            respondedAt:
              workerResponse?.respondedAt ||
              null,
          };
        });

      return res.status(200).json({
        success: true,
        projects:
          workerProjects,
      });
    } catch (error) {
      console.error(
        "Get worker projects error:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Unable to retrieve assigned projects",
      });
    }
  }
);

/* WORKER: Accept or reject assignment */
router.put(
  "/worker/project/:id/respond",
  ...approvedWorkerOnly,
  async (req, res) => {
    try {
      const workerId =
        req.user?.id;

      const projectId =
        req.params.id;

      const responseStatus =
        req.body.status;

      if (
        !mongoose.isValidObjectId(
          workerId
        )
      ) {
        return res.status(401).json({
          success: false,
          message:
            "Invalid worker authentication token",
        });
      }

      if (
        !mongoose.isValidObjectId(
          projectId
        )
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Invalid project ID",
        });
      }

      if (
        ![
          "Accepted",
          "Rejected",
        ].includes(
          responseStatus
        )
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Response must be Accepted or Rejected",
        });
      }

      const project =
        await Project.findOne({
          _id: projectId,

          assignedWorkers:
            workerId,
        });

      if (!project) {
        return res.status(404).json({
          success: false,
          message:
            "Project not found or it is not assigned to you",
        });
      }

      if (
        !Array.isArray(
          project.workerResponses
        )
      ) {
        project.workerResponses = [];
      }

      let workerResponse =
        project.workerResponses.find(
          (response) =>
            response.worker
              ?.toString() ===
            workerId.toString()
        );

      if (!workerResponse) {
        project.workerResponses.push({
          worker: workerId,
          status: "Pending",
          respondedAt: null,
        });

        workerResponse =
          project.workerResponses[
            project.workerResponses
              .length - 1
          ];
      }

      if (
        workerResponse.status !==
        "Pending"
      ) {
        return res.status(400).json({
          success: false,

          message:
            `This assignment has already been ${workerResponse.status.toLowerCase()}`,
        });
      }

      const respondedAt =
        new Date();

      workerResponse.status =
        responseStatus;

      workerResponse.respondedAt =
        respondedAt;

      project.notifications.push({
        message:
          `Worker assignment ${responseStatus.toLowerCase()}`,
      });

      await project.save();

      const worker =
        await Worker.findById(
          workerId
        ).select(
          "fullName email profession"
        );

      await project.populate(
        "client",
        "fullName email"
      );

      await project.populate(
        "assignedWorkers",
        "fullName email profession region city"
      );

      await project.populate(
        "workerResponses.worker",
        "fullName email profession"
      );

      const formattedResponseDate =
        respondedAt.toLocaleString(
          "en-GB"
        );

      const colour =
        responseStatus ===
        "Accepted"
          ? "#15803d"
          : "#dc2626";

      const background =
        responseStatus ===
        "Accepted"
          ? "#f0fdf4"
          : "#fef2f2";

      const emailNotifications = [];

      if (worker?.email) {
        emailNotifications.push(
          sendNotificationEmail({
            to: worker.email,

            subject:
              `Assignment ${responseStatus.toLowerCase()}: ${project.projectName}`,

            context:
              `Worker assignment response for ${worker.fullName}`,

            html: basicEmail({
              heading:
                `Assignment ${responseStatus.toLowerCase()}`,

              colour,

              greeting:
                `Hello ${worker.fullName},`,

              content: `
                <p>Your response has been recorded successfully.</p>

                <div style="margin:24px 0;padding:16px;background:${background};border-radius:8px;">
                  <p><strong>Project:</strong> ${project.projectName}</p>
                  <p><strong>Response:</strong> ${responseStatus}</p>
                  <p><strong>Response time:</strong> ${formattedResponseDate}</p>
                </div>
              `,
            }),
          })
        );
      }

      if (project.client?.email) {
        emailNotifications.push(
          sendNotificationEmail({
            to: project.client.email,

            subject:
              `Worker ${responseStatus.toLowerCase()} assignment: ${project.projectName}`,

            context:
              `Client worker-response notification for ${project.projectName}`,

            html: basicEmail({
              heading:
                "Worker assignment response",

              colour,

              greeting:
                `Hello ${project.client.fullName},`,

              content: `
                <p>A worker has responded to the assignment.</p>

                <div style="margin:24px 0;padding:16px;background:${background};border-radius:8px;">
                  <p><strong>Worker:</strong> ${worker?.fullName || "Assigned worker"}</p>
                  <p><strong>Profession:</strong> ${worker?.profession || "Not specified"}</p>
                  <p><strong>Project:</strong> ${project.projectName}</p>
                  <p><strong>Response:</strong> ${responseStatus}</p>
                  <p><strong>Response time:</strong> ${formattedResponseDate}</p>
                </div>
              `,
            }),
          })
        );
      }

      const notificationResults =
        await Promise.allSettled(
          emailNotifications
        );

      const failedNotifications =
        notificationResults.filter(
          (result) =>
            result.status ===
            "rejected"
        );

      if (
        failedNotifications.length >
        0
      ) {
        console.error(
          `${failedNotifications.length} assignment-response email notification(s) failed`
        );
      }

      return res.status(200).json({
        success: true,

        message:
          `Assignment ${responseStatus.toLowerCase()} successfully`,

        projectId:
          project._id,

        assignmentStatus:
          responseStatus,

        respondedAt,

        project,
      });
    } catch (error) {
      console.error(
        "Worker assignment response error:",
        error
      );

      return res.status(500).json({
        success: false,

        message:
          "Unable to update assignment response",
      });
    }
  }
);

/* ADMIN: Assign Workers */
router.put(
  "/:id/assign-workers",
  ...adminOnly,
  async (req, res) => {
    try {
      const { assignedWorkers } = req.body;

      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid project ID" });
      }

      if (!Array.isArray(assignedWorkers)) {
        return res.status(400).json({
          message: "Assigned Workers must be an array",
        });
      }

      const invalidWorkerId = assignedWorkers.find(
        (workerId) => !mongoose.isValidObjectId(workerId)
      );

      if (invalidWorkerId) {
        return res.status(400).json({
          message: "One or more Worker IDs are invalid",
        });
      }

      const uniqueWorkerIds = [
        ...new Set(assignedWorkers.map((workerId) => workerId.toString())),
      ];

      const approvedWorkers = await Worker.find({
        _id: { $in: uniqueWorkerIds },
        status: "Approved",
      }).select("_id fullName email profession");

      if (approvedWorkers.length !== uniqueWorkerIds.length) {
        return res.status(400).json({
          message: "One or more Workers are missing or not approved",
        });
      }

      const project = await Project.findById(req.params.id);

      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const previousWorkerIds = (project.assignedWorkers || []).map(
        (workerId) => workerId.toString()
      );
      const newlyAssignedWorkerIds = uniqueWorkerIds.filter(
        (workerId) => !previousWorkerIds.includes(workerId)
      );

      if (!Array.isArray(project.workerResponses)) {
        project.workerResponses = [];
      }

      project.workerResponses = project.workerResponses.filter((response) =>
        uniqueWorkerIds.includes(response.worker.toString())
      );

      uniqueWorkerIds.forEach((workerId) => {
        const existingResponse = project.workerResponses.find(
          (response) => response.worker.toString() === workerId
        );

        if (!existingResponse) {
          project.workerResponses.push({
            worker: workerId,
            status: "Pending",
            respondedAt: null,
          });
        }
      });

      project.assignedWorkers = uniqueWorkerIds;
      project.notifications.push({
        message: `${uniqueWorkerIds.length} Worker${
          uniqueWorkerIds.length === 1 ? "" : "s"
        } assigned to the project`,
      });

      await project.save();
      await populateProject(project);

      if (project.client?.email) {
        const workerList = project.assignedWorkers.length
          ? project.assignedWorkers
              .map(
                (worker) => `
                  <li>
                    <strong>${worker.fullName}</strong>
                    ${worker.profession ? ` - ${worker.profession}` : ""}
                  </li>
                `
              )
              .join("")
          : "<li>No Workers are currently assigned.</li>";

        await safeSendNotificationEmail({
          to: project.client.email,
          subject: `Worker assignment updated: ${project.projectName}`,
          context: "Client Worker assignment notification",
          html: basicEmail({
            heading: "Worker assignment updated",
            colour: "#7c3aed",
            greeting: `Hello ${project.client.fullName},`,
            content: `
              <p>Worker assignments for <strong>${project.projectName}</strong> have been updated.</p>
              <ul>${workerList}</ul>
            `,
          }),
        });
      }

      const newlyAssignedWorkers = approvedWorkers.filter((worker) =>
        newlyAssignedWorkerIds.includes(worker._id.toString())
      );
      const formattedStartDate = project.startDate
        ? new Date(project.startDate).toLocaleDateString("en-GB")
        : "Not specified";
      const formattedEndDate = project.expectedEndDate
        ? new Date(project.expectedEndDate).toLocaleDateString("en-GB")
        : "Not specified";

      const workerEmailResults = await Promise.allSettled(
        newlyAssignedWorkers.map(async (worker) => {
          if (!worker.email) {
            return { skipped: true, workerId: worker._id.toString() };
          }

          return sendNotificationEmail({
            to: worker.email,
            subject: `New project assignment: ${project.projectName}`,
            context: `Worker assignment notification for ${worker.fullName}`,
            html: basicEmail({
              heading: "New project assignment",
              colour: "#15803d",
              greeting: `Hello ${worker.fullName},`,
              content: `
                <p>You have been assigned to a new project.</p>
                <p><strong>Project:</strong> ${project.projectName}</p>
                <p><strong>Location:</strong> ${project.projectLocation}</p>
                <p><strong>Start date:</strong> ${formattedStartDate}</p>
                <p><strong>Expected completion:</strong> ${formattedEndDate}</p>
                <p>Sign in to the Worker Portal to accept or reject the assignment.</p>
              `,
            }),
          });
        })
      );

      const failedWorkerEmails = workerEmailResults.filter(
        (result) => result.status === "rejected"
      );
      if (failedWorkerEmails.length > 0) {
        console.error(
          `${failedWorkerEmails.length} Worker assignment email notification(s) failed`
        );
      }

      return res.status(200).json(project);
    } catch (error) {
      console.error("Assign Workers error:", error);
      return res.status(500).json({ message: "Unable to assign Workers" });
    }
  }
);

/* ADMIN: Update project progress */
router.put(
  "/:id/update-progress",
  ...adminOnly,
  async (req, res) => {
    try {
      const { projectStatus, progress } = req.body;
      const numericProgress = Number(progress);
      const allowedStatuses = [
        "Planning",
        "Foundation",
        "Block Work",
        "Roofing",
        "Electrical",
        "Plumbing",
        "Finishing",
        "Completed",
      ];

      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid project ID" });
      }

      if (
        !Number.isFinite(numericProgress) ||
        numericProgress < 0 ||
        numericProgress > 100
      ) {
        return res.status(400).json({
          message: "Progress must be between 0 and 100",
        });
      }

      if (!allowedStatuses.includes(projectStatus)) {
        return res.status(400).json({ message: "Invalid project status" });
      }

      const project = await Project.findById(req.params.id).populate(
        "client",
        "fullName email"
      );

      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      project.projectStatus = projectStatus;
      project.progress = numericProgress;
      project.notifications.push({
        message: `Progress updated to ${numericProgress}%`,
      });
      await project.save();

      if (project.client?.email) {
        await safeSendNotificationEmail({
          to: project.client.email,
          subject: `Project progress updated: ${project.projectName}`,
          context: "Project progress",
          html: basicEmail({
            heading: "Project progress updated",
            colour: "#2563eb",
            greeting: `Hello ${project.client.fullName},`,
            content: `
              <p><strong>Project:</strong> ${project.projectName}</p>
              <p><strong>Status:</strong> ${projectStatus}</p>
              <p><strong>Progress:</strong> ${numericProgress}%</p>
            `,
          }),
        });
      }

      await populateProject(project);
      return res.status(200).json(project);
    } catch (error) {
      console.error("Update progress error:", error);
      return res.status(500).json({
        message: "Unable to update project progress",
      });
    }
  }
);

/* ADMIN: Upload project photo */
router.put(
  "/:id/upload-photo",
  ...adminOnly,
  upload.single("photo"),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid project ID" });
      }

      if (!req.file) {
        return res.status(400).json({ message: "No photo was uploaded" });
      }

      const project = await Project.findById(req.params.id).populate(
        "client",
        "fullName email"
      );

      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      project.projectPhotos.push(`/uploads/${req.file.filename}`);
      project.notifications.push({ message: "New project photo uploaded" });
      await project.save();

      if (project.client?.email) {
        await safeSendNotificationEmail({
          to: project.client.email,
          subject: `New photo uploaded for ${project.projectName}`,
          context: "Project photo",
          html: basicEmail({
            heading: "New project photo uploaded",
            colour: "#ea580c",
            greeting: `Hello ${project.client.fullName},`,
            content: `<p>A new photo has been uploaded for <strong>${project.projectName}</strong>.</p>`,
          }),
        });
      }

      await populateProject(project);
      return res.status(200).json(project);
    } catch (error) {
      console.error("Upload photo error:", error);
      return res.status(500).json({
        message: "Unable to upload project photo",
      });
    }
  }
);

/* ADMIN: Add update */
router.put(
  "/:id/add-update",
  ...adminOnly,
  async (req, res) => {
    try {
      const cleanTitle = req.body.title?.trim();
      const cleanDescription = req.body.description?.trim();

      if (!cleanTitle || !cleanDescription) {
        return res.status(400).json({
          message: "Title and description are required",
        });
      }

      const project = await Project.findById(req.params.id).populate(
        "client",
        "fullName email"
      );

      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      project.updates.push({
        title: cleanTitle,
        description: cleanDescription,
      });
      project.notifications.push({
        message: `Project update added: ${cleanTitle}`,
      });
      await project.save();

      if (project.client?.email) {
        await safeSendNotificationEmail({
          to: project.client.email,
          subject: `New update for ${project.projectName}`,
          context: "Project update",
          html: basicEmail({
            heading: "New project update",
            colour: "#4f46e5",
            greeting: `Hello ${project.client.fullName},`,
            content: `<h2>${cleanTitle}</h2><p>${cleanDescription}</p>`,
          }),
        });
      }

      await populateProject(project);
      return res.status(200).json(project);
    } catch (error) {
      console.error("Add update error:", error);
      return res.status(500).json({ message: "Unable to add project update" });
    }
  }
);

/* ADMIN: Add expense */
router.put(
  "/:id/add-expense",
  ...adminOnly,
  async (req, res) => {
    try {
      const description = req.body.description?.trim();
      const amount = Number(req.body.amount);

      if (!description) {
        return res.status(400).json({
          message: "Expense description is required",
        });
      }

      if (!Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({
          message: "A valid expense amount is required",
        });
      }

      const project = await Project.findById(req.params.id).populate(
        "client",
        "fullName email"
      );

      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      project.expenses.push({ description, amount });
      project.notifications.push({
        message: `Expense added: ${description} - ₵${amount.toLocaleString()}`,
      });
      await project.save();

      if (project.client?.email) {
        await safeSendNotificationEmail({
          to: project.client.email,
          subject: `New expense for ${project.projectName}`,
          context: "Project expense",
          html: basicEmail({
            heading: "New project expense",
            colour: "#ca8a04",
            greeting: `Hello ${project.client.fullName},`,
            content: `
              <p><strong>Description:</strong> ${description}</p>
              <p><strong>Amount:</strong> ₵${amount.toLocaleString()}</p>
            `,
          }),
        });
      }

      await populateProject(project);
      return res.status(200).json(project);
    } catch (error) {
      console.error("Add expense error:", error);
      return res.status(500).json({ message: "Unable to add project expense" });
    }
  }
);

/* ADMIN: Add payment manually */
router.put(
  "/:id/add-payment",
  ...adminOnly,
  async (req, res) => {
    try {
      const amount = Number(req.body.amount);
      const method = req.body.method?.trim();
      const reference = req.body.reference?.trim();

      if (!Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({
          message: "A valid payment amount is required",
        });
      }

      if (!method || !reference) {
        return res.status(400).json({
          message: "Payment method and reference are required",
        });
      }

      const project = await Project.findById(req.params.id);

      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      project.payments.push({ amount, method, reference });
      project.notifications.push({
        message: `Payment added: ₵${amount.toLocaleString()}`,
      });
      await project.save();
      await populateProject(project);

      return res.status(200).json(project);
    } catch (error) {
      console.error("Add payment error:", error);
      return res.status(500).json({ message: "Unable to add payment" });
    }
  }
);

/* CLIENT: Submit payment request */
router.put(
  "/:id/request-payment",
  ...approvedClientOnly,
  async (req, res) => {
    try {
      const amount = Number(req.body.amount);
      const method = req.body.method?.trim();
      const reference = req.body.reference?.trim();

      if (!Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({
          message: "A valid payment amount is required",
        });
      }

      if (!method || !reference) {
        return res.status(400).json({
          message: "Payment method and reference are required",
        });
      }

      const project = await Project.findOne({
        _id: req.params.id,
        client: req.user.id,
      }).populate("client", "fullName email");

      if (!project) {
        return res.status(404).json({
          message:
            "Project not found or you do not have permission to submit a payment request for it",
        });
      }

      project.paymentRequests.push({
        amount,
        method,
        reference,
        status: "Pending",
      });
      project.notifications.push({
        message: `Payment request submitted: ₵${amount.toLocaleString()}`,
      });
      await project.save();

      if (project.client?.email) {
        await safeSendNotificationEmail({
          to: project.client.email,
          subject: `Payment request received for ${project.projectName}`,
          context: "Payment request",
          html: basicEmail({
            heading: "Payment request received",
            colour: "#059669",
            greeting: `Hello ${project.client.fullName},`,
            content: `
              <p><strong>Amount:</strong> ₵${amount.toLocaleString()}</p>
              <p><strong>Method:</strong> ${method}</p>
              <p><strong>Reference:</strong> ${reference}</p>
              <p>The request is awaiting verification.</p>
            `,
          }),
        });
      }

      await populateProject(project);
      return res.status(200).json(project);
    } catch (error) {
      console.error("Request payment error:", error);
      return res.status(500).json({
        message: "Unable to submit payment request",
      });
    }
  }
);

/* ADMIN: Approve payment request */
router.put(
  "/:id/approve-payment/:requestId",
  ...adminOnly,
  async (req, res) => {
    try {
      const project = await Project.findById(req.params.id).populate(
        "client",
        "fullName email"
      );

      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const request = project.paymentRequests.id(req.params.requestId);

      if (!request) {
        return res.status(404).json({ message: "Payment request not found" });
      }

      if (request.status !== "Pending") {
        return res.status(400).json({
          message: "Only pending requests can be approved",
        });
      }

      const payment = {
        amount: Number(request.amount),
        method: request.method,
        reference: request.reference,
      };

      project.payments.push(payment);
      project.notifications.push({
        message: `Payment approved: ₵${payment.amount.toLocaleString()}`,
      });
      request.deleteOne();
      await project.save();

      if (project.client?.email) {
        await safeSendNotificationEmail({
          to: project.client.email,
          subject: `Payment approved for ${project.projectName}`,
          context: "Payment approval",
          html: basicEmail({
            heading: "Payment approved",
            colour: "#15803d",
            greeting: `Hello ${project.client.fullName},`,
            content: `
              <p><strong>Amount:</strong> ₵${payment.amount.toLocaleString()}</p>
              <p><strong>Method:</strong> ${payment.method}</p>
              <p><strong>Reference:</strong> ${payment.reference}</p>
            `,
          }),
        });
      }

      await populateProject(project);
      return res.status(200).json(project);
    } catch (error) {
      console.error("Approve payment error:", error);
      return res.status(500).json({ message: "Unable to approve payment" });
    }
  }
);

/* ADMIN: Reject payment request */
router.put(
  "/:id/reject-payment/:requestId",
  ...adminOnly,
  async (req, res) => {
    try {
      const reason = req.body.reason?.trim();

      if (!reason) {
        return res.status(400).json({
          message: "A rejection reason is required",
        });
      }

      const project = await Project.findById(req.params.id).populate(
        "client",
        "fullName email"
      );

      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const request = project.paymentRequests.id(req.params.requestId);

      if (!request) {
        return res.status(404).json({ message: "Payment request not found" });
      }

      if (request.status !== "Pending") {
        return res.status(400).json({
          message: "Only pending payment requests can be rejected",
        });
      }

      request.status = "Rejected";
      request.rejectionReason = reason;
      project.notifications.push({
        message: `Payment request rejected: ₵${Number(
          request.amount
        ).toLocaleString()}`,
      });
      await project.save();

      if (project.client?.email) {
        await safeSendNotificationEmail({
          to: project.client.email,
          subject: `Payment request requires attention: ${project.projectName}`,
          context: "Payment rejection",
          html: basicEmail({
            heading: "Payment request requires attention",
            colour: "#dc2626",
            greeting: `Hello ${project.client.fullName},`,
            content: `
              <p><strong>Amount:</strong> ₵${Number(
                request.amount
              ).toLocaleString()}</p>
              <p><strong>Reference:</strong> ${request.reference}</p>
              <p><strong>Reason:</strong> ${reason}</p>
            `,
          }),
        });
      }

      await populateProject(project);
      return res.status(200).json(project);
    } catch (error) {
      console.error("Reject payment error:", error);
      return res.status(500).json({
        message: "Unable to reject payment request",
      });
    }
  }
);

/* ADMIN: Calculate or recalculate commission */
router.put(
  "/:id/commission/calculate",
  ...adminOnly,
  async (req, res) => {
    try {
      const projectId = req.params.id;
      const rate = Number(req.body.rate);

      if (!mongoose.isValidObjectId(projectId)) {
        return res.status(400).json({ message: "Invalid project ID" });
      }

      if (!Number.isFinite(rate) || rate < 5 || rate > 10) {
        return res.status(400).json({
          message: "Commission rate must be between 5% and 10%",
        });
      }

      const project = await Project.findById(projectId);

      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const basisAmount = Number(project.budget) || 0;
      const totalAmount = Number((basisAmount * (rate / 100)).toFixed(2));
      const paidAmount = Number(project.commission?.paidAmount || 0);

      if (paidAmount > totalAmount) {
        return res.status(400).json({
          message:
            "The recalculated commission cannot be lower than the amount already paid",
        });
      }

      const outstandingAmount = Number((totalAmount - paidAmount).toFixed(2));
      let status = "Pending";

      if (paidAmount > 0 && outstandingAmount > 0) {
        status = "Partially Paid";
      } else if (outstandingAmount === 0) {
        status = "Paid";
      }

      project.commission.rate = rate;
      project.commission.basisAmount = basisAmount;
      project.commission.totalAmount = totalAmount;
      project.commission.paidAmount = paidAmount;
      project.commission.outstandingAmount = outstandingAmount;
      project.commission.status = status;
      project.commission.calculatedAt = new Date();
      project.commission.fullyPaidAt = status === "Paid" ? new Date() : null;
      project.notifications.push({
        message: `Project commission recalculated at ${rate}%`,
      });

      await project.save();
      await populateProject(project);
      return res.status(200).json(project);
    } catch (error) {
      console.error("Calculate commission error:", error);
      return res.status(500).json({
        message: "Unable to calculate project commission",
      });
    }
  }
);

/* ADMIN: Record commission payment */
router.post(
  "/:id/commission/payments",
  ...adminOnly,
  async (req, res) => {
    try {
      const projectId = req.params.id;
      const amount = Number(req.body.amount);
      const method = req.body.method?.trim();
      const reference = req.body.reference?.trim();
      const notes = req.body.notes?.trim() || "";

      if (!mongoose.isValidObjectId(projectId)) {
        return res.status(400).json({ message: "Invalid project ID" });
      }

      if (!Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({
          message: "A valid commission payment amount is required",
        });
      }

      if (!method || !reference) {
        return res.status(400).json({
          message: "Payment method and reference are required",
        });
      }

      const project = await Project.findById(projectId).populate(
        "client",
        "fullName email"
      );

      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const totalAmount = Number(project.commission?.totalAmount || 0);
      const currentPaidAmount = Number(project.commission?.paidAmount || 0);
      const currentOutstanding = Number(
        project.commission?.outstandingAmount || 0
      );

      if (totalAmount <= 0) {
        return res.status(400).json({
          message: "Calculate the project commission before recording a payment",
        });
      }

      if (currentOutstanding <= 0) {
        return res.status(400).json({
          message: "The project commission has already been paid",
        });
      }

      if (amount > currentOutstanding) {
        return res.status(400).json({
          message: `Payment cannot exceed the outstanding commission of ₵${currentOutstanding.toLocaleString()}`,
        });
      }

      project.commission.payments.push({
        amount,
        method,
        reference,
        notes,
        paidAt: new Date(),
        recordedBy: req.user.id,
      });

      const newPaidAmount = Number((currentPaidAmount + amount).toFixed(2));
      const newOutstandingAmount = Number(
        (totalAmount - newPaidAmount).toFixed(2)
      );

      project.commission.paidAmount = newPaidAmount;
      project.commission.outstandingAmount = newOutstandingAmount;
      project.commission.status =
        newOutstandingAmount === 0 ? "Paid" : "Partially Paid";
      project.commission.fullyPaidAt =
        newOutstandingAmount === 0 ? new Date() : null;
      project.notifications.push({
        message: `Commission payment recorded: ₵${amount.toLocaleString()}`,
      });

      await project.save();

      await createAuditLog({
  req,

  action:
    "COMMISSION_PAYMENT_RECORDED",

  category:
    "Commission",

  description:
    `Commission payment recorded for ${project.projectName}`,

  target: {
    type: "Project",
    id: project._id,
    name: project.projectName,
  },

  before: {
    paidAmount:
      currentPaidAmount,

    outstandingAmount:
      currentOutstanding,

    status:
      currentPaidAmount === 0
        ? "Pending"
        : "Partially Paid",
  },

  after: {
    paidAmount:
      newPaidAmount,

    outstandingAmount:
      newOutstandingAmount,

    status:
      project.commission.status,
  },

  metadata: {
    paymentAmount:
      amount,

    paymentMethod:
      method,

    paymentReference:
      reference,
  },
});

      await populateProject(project);

      if (project.client?.email) {
        await safeSendNotificationEmail({
          to: project.client.email,
          subject: `Commission payment recorded: ${project.projectName}`,
          context: "Commission payment",
          html: basicEmail({
            heading: "Commission payment recorded",
            colour: "#15803d",
            greeting: `Hello ${project.client.fullName},`,
            content: `
              <p><strong>This payment:</strong> ₵${amount.toLocaleString()}</p>
              <p><strong>Method:</strong> ${method}</p>
              <p><strong>Reference:</strong> ${reference}</p>
              <p><strong>Total commission:</strong> ₵${totalAmount.toLocaleString()}</p>
              <p><strong>Total paid:</strong> ₵${newPaidAmount.toLocaleString()}</p>
              <p><strong>Outstanding:</strong> ₵${newOutstandingAmount.toLocaleString()}</p>
              <p><strong>Status:</strong> ${project.commission.status}</p>
            `,
          }),
        });
      }

      return res.status(200).json(project);
    } catch (error) {
      console.error("Record commission payment error:", error);
      return res.status(500).json({
        message: "Unable to record commission payment",
      });
    }
  }
);

router.get(
  "/financial/summary",
  ...adminOnly,
  async (req, res) => {
    try {
      const summaryResults =
        await Project.aggregate([
          {
            $project: {
              budget: {
                $ifNull: [
                  "$budget",
                  0,
                ],
              },

              progress: {
                $ifNull: [
                  "$progress",
                  0,
                ],
              },

              projectStatus: 1,

              totalExpenses: {
                $sum: {
                  $map: {
                    input: {
                      $ifNull: [
                        "$expenses",
                        [],
                      ],
                    },

                    as: "expense",

                    in: {
                      $ifNull: [
                        "$$expense.amount",
                        0,
                      ],
                    },
                  },
                },
              },

              totalClientPayments: {
                $sum: {
                  $map: {
                    input: {
                      $ifNull: [
                        "$payments",
                        [],
                      ],
                    },

                    as: "payment",

                    in: {
                      $ifNull: [
                        "$$payment.amount",
                        0,
                      ],
                    },
                  },
                },
              },

              pendingPaymentRequests: {
                $size: {
                  $filter: {
                    input: {
                      $ifNull: [
                        "$paymentRequests",
                        [],
                      ],
                    },

                    as: "request",

                    cond: {
                      $eq: [
                        "$$request.status",
                        "Pending",
                      ],
                    },
                  },
                },
              },

              totalCommission: {
                $ifNull: [
                  "$commission.totalAmount",
                  0,
                ],
              },

              commissionPaid: {
                $ifNull: [
                  "$commission.paidAmount",
                  0,
                ],
              },

              commissionOutstanding: {
                $ifNull: [
                  "$commission.outstandingAmount",
                  0,
                ],
              },

              commissionStatus: {
                $ifNull: [
                  "$commission.status",
                  "Pending",
                ],
              },
            },
          },

          {
            $group: {
              _id: null,

              totalProjects: {
                $sum: 1,
              },

              totalProjectValue: {
                $sum: "$budget",
              },

              totalExpenses: {
                $sum: "$totalExpenses",
              },

              totalClientPayments: {
                $sum:
                  "$totalClientPayments",
              },

              totalCommission: {
                $sum:
                  "$totalCommission",
              },

              commissionReceived: {
                $sum:
                  "$commissionPaid",
              },

              outstandingCommission: {
                $sum:
                  "$commissionOutstanding",
              },

              pendingPaymentRequests: {
                $sum:
                  "$pendingPaymentRequests",
              },

              completedProjects: {
                $sum: {
                  $cond: [
                    {
                      $eq: [
                        "$projectStatus",
                        "Completed",
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },

              pendingCommissionProjects: {
                $sum: {
                  $cond: [
                    {
                      $eq: [
                        "$commissionStatus",
                        "Pending",
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },

              partiallyPaidCommissionProjects: {
                $sum: {
                  $cond: [
                    {
                      $eq: [
                        "$commissionStatus",
                        "Partially Paid",
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },

              paidCommissionProjects: {
                $sum: {
                  $cond: [
                    {
                      $eq: [
                        "$commissionStatus",
                        "Paid",
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },

              averageProgress: {
                $avg: "$progress",
              },
            },
          },

          {
            $project: {
              _id: 0,

              totalProjects: 1,
              completedProjects: 1,
              totalProjectValue: 1,
              totalExpenses: 1,
              totalClientPayments: 1,
              totalCommission: 1,
              commissionReceived: 1,
              outstandingCommission: 1,
              pendingPaymentRequests: 1,
              pendingCommissionProjects: 1,
              partiallyPaidCommissionProjects: 1,
              paidCommissionProjects: 1,

              averageProgress: {
                $round: [
                  "$averageProgress",
                  1,
                ],
              },

              projectBalance: {
                $subtract: [
                  "$totalProjectValue",
                  "$totalClientPayments",
                ],
              },

              commissionCollectionRate: {
                $cond: [
                  {
                    $gt: [
                      "$totalCommission",
                      0,
                    ],
                  },

                  {
                    $round: [
                      {
                        $multiply: [
                          {
                            $divide: [
                              "$commissionReceived",
                              "$totalCommission",
                            ],
                          },
                          100,
                        ],
                      },
                      1,
                    ],
                  },

                  0,
                ],
              },
            },
          },
        ]);

      const emptySummary = {
        totalProjects: 0,
        completedProjects: 0,
        totalProjectValue: 0,
        totalExpenses: 0,
        totalClientPayments: 0,
        projectBalance: 0,
        totalCommission: 0,
        commissionReceived: 0,
        outstandingCommission: 0,
        commissionCollectionRate: 0,
        pendingPaymentRequests: 0,
        pendingCommissionProjects: 0,
        partiallyPaidCommissionProjects: 0,
        paidCommissionProjects: 0,
        averageProgress: 0,
      };

      const summary =
        summaryResults[0] ||
        emptySummary;

      res.status(200).json(summary);
    } catch (error) {
      console.error(
        "Financial summary error:",
        error
      );

      res.status(500).json({
        message:
          "Unable to retrieve financial summary",
      });
    }
  }
);

/* ADMIN: Get commission payment history */
router.get(
  "/financial/commission-payments",
  ...adminOnly,
  async (req, res) => {
    try {
      const projects = await Project.find({
        "commission.payments.0": {
          $exists: true,
        },
      })
        .select(
          [
            "projectName",
            "projectLocation",
            "projectType",
            "client",
            "commission.rate",
            "commission.totalAmount",
            "commission.paidAmount",
            "commission.outstandingAmount",
            "commission.status",
            "commission.payments",
          ].join(" ")
        )
        .populate(
          "client",
          "fullName email phone country city"
        )
        .populate(
          "commission.payments.recordedBy",
          "fullName email"
        )
        .lean();

      const commissionPaymentHistory = [];

      for (const project of projects) {
        const commission = project.commission || {};
        const payments = Array.isArray(commission.payments)
          ? [...commission.payments]
          : [];

        /*
         * Sort oldest first so the balance before and after each
         * payment can be calculated correctly.
         */
        payments.sort((firstPayment, secondPayment) => {
          const firstDate = new Date(
            firstPayment.paidAt ||
              firstPayment.createdAt ||
              0
          ).getTime();

          const secondDate = new Date(
            secondPayment.paidAt ||
              secondPayment.createdAt ||
              0
          ).getTime();

          return firstDate - secondDate;
        });

        const totalCommission = Number(
          commission.totalAmount || 0
        );

        let cumulativePaid = 0;

        for (const payment of payments) {
          const paymentAmount = Number(
            payment.amount || 0
          );

          const paidBeforePayment = cumulativePaid;

          const outstandingBeforePayment = Number(
            Math.max(
              totalCommission - paidBeforePayment,
              0
            ).toFixed(2)
          );

          cumulativePaid = Number(
            (
              cumulativePaid +
              paymentAmount
            ).toFixed(2)
          );

          const outstandingAfterPayment = Number(
            Math.max(
              totalCommission - cumulativePaid,
              0
            ).toFixed(2)
          );

          let paymentStatus = "Partially Paid";

          if (outstandingAfterPayment === 0) {
            paymentStatus = "Paid";
          }

          commissionPaymentHistory.push({
            _id: payment._id,

            project: {
              _id: project._id,
              projectName:
                project.projectName,
              projectLocation:
                project.projectLocation,
              projectType:
                project.projectType,
            },

            client: project.client
              ? {
                  _id: project.client._id,
                  fullName:
                    project.client.fullName,
                  email:
                    project.client.email,
                  phone:
                    project.client.phone,
                  country:
                    project.client.country,
                  city:
                    project.client.city,
                }
              : null,

            amount: paymentAmount,
            method: payment.method || "",
            reference:
              payment.reference || "",
            notes: payment.notes || "",

            paidAt:
              payment.paidAt ||
              payment.createdAt ||
              null,

            recordedBy: payment.recordedBy
              ? {
                  _id:
                    payment.recordedBy._id,
                  fullName:
                    payment.recordedBy
                      .fullName,
                  email:
                    payment.recordedBy.email,
                }
              : null,

            commissionRate: Number(
              commission.rate || 0
            ),

            totalCommission,
            paidBeforePayment,
            paidAfterPayment:
              cumulativePaid,
            outstandingBeforePayment,
            outstandingAfterPayment,
            paymentStatus,

            currentCommissionStatus:
              commission.status ||
              "Pending",

            currentTotalPaid: Number(
              commission.paidAmount || 0
            ),

            currentOutstanding: Number(
              commission.outstandingAmount ||
                0
            ),
          });
        }
      }

      /*
       * Return the most recently recorded payment first.
       */
      commissionPaymentHistory.sort(
        (firstRecord, secondRecord) => {
          const firstDate = firstRecord.paidAt
            ? new Date(
                firstRecord.paidAt
              ).getTime()
            : 0;

          const secondDate = secondRecord.paidAt
            ? new Date(
                secondRecord.paidAt
              ).getTime()
            : 0;

          return secondDate - firstDate;
        }
      );

      const totalAmountRecorded =
        commissionPaymentHistory.reduce(
          (total, payment) =>
            total +
            Number(payment.amount || 0),
          0
        );

      return res.status(200).json({
        totalRecords:
          commissionPaymentHistory.length,

        totalAmountRecorded: Number(
          totalAmountRecorded.toFixed(2)
        ),

        records:
          commissionPaymentHistory,
      });
    } catch (error) {
      console.error(
        "Get commission payment history error:",
        error
      );

      return res.status(500).json({
        message:
          "Unable to retrieve commission payment history",
      });
    }
  }
);

/* CLIENT: Get one owned project */
router.get(
  "/client/project/:id",
  ...approvedClientOnly,
  async (req, res) => {
    try {
      const projectId =
        req.params.id;

      const clientId =
        req.user?.id ||
        req.user?._id;

      if (
        !mongoose.isValidObjectId(
          projectId
        )
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Invalid project ID",
        });
      }

      if (
        !mongoose.isValidObjectId(
          clientId
        )
      ) {
        return res.status(401).json({
          success: false,
          message:
            "Invalid client authentication token",
        });
      }

      const project =
        await Project.findOne({
          _id: projectId,
          client: clientId,
        })
          .populate(
            "client",
            "fullName email phone country city status"
          )
          .populate(
            "assignedWorkers",
            "fullName email phone profession yearsOfExperience region city status"
          )
          .populate(
            "workerResponses.worker",
            "fullName email phone profession region city"
          );

      if (!project) {
        return res.status(404).json({
          success: false,
          message:
            "Project not found or you do not have permission to view it",
        });
      }

      return res.status(200).json({
        success: true,
        project,
      });
    } catch (error) {
      console.error(
        "Get client project error:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Unable to retrieve project",
      });
    }
  }
);

/* ADMIN: Generic project lookup. Keep this final among GET routes. */
router.get(
  "/:id",
  ...adminOnly,
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid project ID" });
      }

      const project = await Project.findById(req.params.id).populate(
        projectPopulation
      );

      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      return res.status(200).json(project);
    } catch (error) {
      console.error("Get project details error:", error);
      return res.status(500).json({ message: "Unable to retrieve project" });
    }
  }
);

module.exports = router;
