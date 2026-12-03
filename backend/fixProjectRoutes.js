const fs = require("fs");
const path = require("path");

const possiblePaths = [
  path.join(
    __dirname,
    "routes",
    "projectRoutes.js"
  ),
  path.join(
    __dirname,
    "routes",
    "projects.js"
  ),
];

const projectRoutesPath =
  possiblePaths.find((filePath) =>
    fs.existsSync(filePath)
  );

if (!projectRoutesPath) {
  console.error(
    "Could not find routes/projectRoutes.js or routes/projects.js"
  );

  process.exit(1);
}

const backupPath =
  `${projectRoutesPath}.backup-${Date.now()}`;

let source = fs.readFileSync(
  projectRoutesPath,
  "utf8"
);

fs.copyFileSync(
  projectRoutesPath,
  backupPath
);

console.log(
  `Backup created: ${backupPath}`
);

const middlewareImportPattern =
  /const\s*\{\s*protect,\s*requireRole,?(?:\s*requireApproved,?)?\s*\}\s*=\s*require\(\s*["']\.\.\/middleware\/authMiddleware["']\s*\);/;

if (
  !middlewareImportPattern.test(source)
) {
  console.error(
    "Could not locate the authMiddleware import."
  );

  process.exit(1);
}

source = source.replace(
  middlewareImportPattern,
  `const {
  protect,
  requireRole,
  requireApproved,
} = require("../middleware/authMiddleware");`
);

const adminOnlyPattern =
  /const\s+adminOnly\s*=\s*\[\s*protect,\s*requireRole\(["']admin["']\),?\s*\];/;

if (!adminOnlyPattern.test(source)) {
  console.error(
    "Could not locate the adminOnly middleware group."
  );

  process.exit(1);
}

source = source.replace(
  adminOnlyPattern,
  `const adminOnly = [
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
];`
);

const clientAndWorkerStart =
  source.indexOf(
    "/* CLIENT: Get authenticated client's projects */"
  );

const adminAssignWorkersStart =
  source.indexOf(
    "/* ADMIN: Assign Workers */"
  );

if (
  clientAndWorkerStart === -1 ||
  adminAssignWorkersStart === -1 ||
  adminAssignWorkersStart <=
    clientAndWorkerStart
) {
  console.error(
    "Could not locate the client/worker route section."
  );

  process.exit(1);
}

const fixedClientAndWorkerRoutes = `/* CLIENT: Get authenticated client's projects */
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

/* CLIENT: Get one owned project */
router.get(
  "/client/project/:id",
  ...approvedClientOnly,
  async (req, res) => {
    try {
      const projectId =
        req.params.id;

      const clientId =
        req.user?.id;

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
            "fullName profession region city"
          )
          .populate(
            "workerResponses.worker",
            "fullName profession region city"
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
            \`This assignment has already been \${workerResponse.status.toLowerCase()}\`,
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
          \`Worker assignment \${responseStatus.toLowerCase()}\`,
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
              \`Assignment \${responseStatus.toLowerCase()}: \${project.projectName}\`,

            context:
              \`Worker assignment response for \${worker.fullName}\`,

            html: basicEmail({
              heading:
                \`Assignment \${responseStatus.toLowerCase()}\`,

              colour,

              greeting:
                \`Hello \${worker.fullName},\`,

              content: \`
                <p>Your response has been recorded successfully.</p>

                <div style="margin:24px 0;padding:16px;background:\${background};border-radius:8px;">
                  <p><strong>Project:</strong> \${project.projectName}</p>
                  <p><strong>Response:</strong> \${responseStatus}</p>
                  <p><strong>Response time:</strong> \${formattedResponseDate}</p>
                </div>
              \`,
            }),
          })
        );
      }

      if (project.client?.email) {
        emailNotifications.push(
          sendNotificationEmail({
            to: project.client.email,

            subject:
              \`Worker \${responseStatus.toLowerCase()} assignment: \${project.projectName}\`,

            context:
              \`Client worker-response notification for \${project.projectName}\`,

            html: basicEmail({
              heading:
                "Worker assignment response",

              colour,

              greeting:
                \`Hello \${project.client.fullName},\`,

              content: \`
                <p>A worker has responded to the assignment.</p>

                <div style="margin:24px 0;padding:16px;background:\${background};border-radius:8px;">
                  <p><strong>Worker:</strong> \${worker?.fullName || "Assigned worker"}</p>
                  <p><strong>Profession:</strong> \${worker?.profession || "Not specified"}</p>
                  <p><strong>Project:</strong> \${project.projectName}</p>
                  <p><strong>Response:</strong> \${responseStatus}</p>
                  <p><strong>Response time:</strong> \${formattedResponseDate}</p>
                </div>
              \`,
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
          \`\${failedNotifications.length} assignment-response email notification(s) failed\`
        );
      }

      return res.status(200).json({
        success: true,

        message:
          \`Assignment \${responseStatus.toLowerCase()} successfully\`,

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

`;

source =
  source.slice(
    0,
    clientAndWorkerStart
  ) +
  fixedClientAndWorkerRoutes +
  source.slice(
    adminAssignWorkersStart
  );

const paymentRequestRoutePattern =
  /router\.put\(\s*["']\/:id\/request-payment["'],\s*protect,\s*requireRole\(["']client["']\),/;

if (
  paymentRequestRoutePattern.test(
    source
  )
) {
  source = source.replace(
    paymentRequestRoutePattern,
    `router.put(
  "/:id/request-payment",
  ...approvedClientOnly,`
  );
}

fs.writeFileSync(
  projectRoutesPath,
  source,
  "utf8"
);

console.log(
  `Fixed project routes written to: ${projectRoutesPath}`
);

try {
  require("child_process").execFileSync(
    process.execPath,
    [
      "--check",
      projectRoutesPath,
    ],
    {
      stdio: "inherit",
    }
  );

  console.log(
    "Syntax check passed successfully."
  );
} catch {
  console.error(
    "Syntax check failed. The original file is available at:"
  );

  console.error(backupPath);

  process.exit(1);
}