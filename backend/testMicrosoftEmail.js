require("dotenv").config();

const {
  sendEmail,
} = require("./services/emailService");

const testMicrosoftEmail = async () => {
  try {
    const senderEmail =
      process.env.MICROSOFT_SENDER_EMAIL?.trim();

    console.log("Starting Microsoft Graph email test...");
    console.log("Sender configured:", senderEmail);
    console.log(
      "Client ID configured:",
      Boolean(process.env.MICROSOFT_CLIENT_ID)
    );
    console.log(
      "Tenant ID configured:",
      Boolean(process.env.MICROSOFT_TENANT_ID)
    );
    console.log(
      "Client secret configured:",
      Boolean(process.env.MICROSOFT_CLIENT_SECRET)
    );

    if (!senderEmail?.includes("@")) {
      throw new Error(
        "MICROSOFT_SENDER_EMAIL is not a valid full email address"
      );
    }

    const result = await sendEmail({
      to: senderEmail,
      subject: "GoBuild email notification test",
      html: `
        <h2>GoBuild email notifications are working</h2>

        <p>
          This test message was sent from the GoBuild backend
          using Microsoft Graph.
        </p>
      `,
    });

    console.log("Email accepted:", result);
  } catch (error) {
    console.error("Email test failed:");
    console.error(error.message);
  }
};

testMicrosoftEmail();