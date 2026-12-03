const msal = require("@azure/msal-node");

const requiredEnvironmentVariables = [
  "MICROSOFT_CLIENT_ID",
  "MICROSOFT_TENANT_ID",
  "MICROSOFT_CLIENT_SECRET",
  "MICROSOFT_SENDER_EMAIL",
];

const getMissingEnvironmentVariables = () =>
  requiredEnvironmentVariables.filter(
    (name) => !String(process.env[name] || "").trim()
  );

const getMicrosoftConfiguration = () => {
  const missingVariables =
    getMissingEnvironmentVariables();

  if (missingVariables.length > 0) {
    throw new Error(
      `Missing Microsoft email configuration: ${missingVariables.join(", ")}`
    );
  }

  const clientId =
    process.env.MICROSOFT_CLIENT_ID.trim();

  const tenantId =
    process.env.MICROSOFT_TENANT_ID.trim();

  const clientSecret =
    process.env.MICROSOFT_CLIENT_SECRET.trim();

  const senderEmail =
    process.env.MICROSOFT_SENDER_EMAIL
      .trim()
      .toLowerCase();

  if (!senderEmail.includes("@")) {
    throw new Error(
      `Invalid MICROSOFT_SENDER_EMAIL: ${senderEmail}`
    );
  }

  return {
    clientId,
    tenantId,
    clientSecret,
    senderEmail,
  };
};

let msalClient = null;
let msalClientConfigurationKey = "";

const getMsalClient = () => {
  const {
    clientId,
    tenantId,
    clientSecret,
  } = getMicrosoftConfiguration();

  const configurationKey =
    `${clientId}:${tenantId}:${clientSecret}`;

  if (
    msalClient &&
    msalClientConfigurationKey === configurationKey
  ) {
    return msalClient;
  }

  msalClient =
    new msal.ConfidentialClientApplication({
      auth: {
        clientId,
        authority:
          `https://login.microsoftonline.com/${tenantId}`,
        clientSecret,
      },
    });

  msalClientConfigurationKey =
    configurationKey;

  return msalClient;
};

const normaliseEmailAddress = (
  value,
  label
) => {
  const email = String(value || "")
    .trim()
    .toLowerCase();

  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(
      email
    )
  ) {
    throw new Error(
      `Invalid ${label} email address: ${email || "empty"}`
    );
  }

  return email;
};

const normaliseRecipients = (to) => {
  const recipients = Array.isArray(to)
    ? to
    : [to];

  const uniqueRecipients = [
    ...new Set(
      recipients
        .filter(Boolean)
        .map((recipient) =>
          normaliseEmailAddress(
            recipient,
            "recipient"
          )
        )
    ),
  ];

  if (uniqueRecipients.length === 0) {
    throw new Error(
      "At least one recipient email address is required"
    );
  }

  return uniqueRecipients;
};

const getAccessToken = async () => {
  const client = getMsalClient();

  const tokenResponse =
    await client.acquireTokenByClientCredential({
      scopes: [
        "https://graph.microsoft.com/.default",
      ],
    });

  if (!tokenResponse?.accessToken) {
    throw new Error(
      "Microsoft Graph did not return an access token"
    );
  }

  return tokenResponse.accessToken;
};

const readGraphError = async (
  response
) => {
  const responseText =
    await response.text();

  if (!responseText) {
    return "No error response was returned";
  }

  try {
    const parsedError =
      JSON.parse(responseText);

    return (
      parsedError?.error?.message ||
      parsedError?.message ||
      responseText
    );
  } catch {
    return responseText;
  }
};

const sendEmail = async ({
  to,
  subject,
  html,
  text = "",
  saveToSentItems = true,
}) => {
  const { senderEmail } =
    getMicrosoftConfiguration();

  const recipients =
    normaliseRecipients(to);

  const cleanSubject =
    String(subject || "").trim();

  const cleanHtml =
    String(html || "").trim();

  const cleanText =
    String(text || "").trim();

  if (!cleanSubject) {
    throw new Error(
      "Email subject is required"
    );
  }

  if (!cleanHtml && !cleanText) {
    throw new Error(
      "Email content is required"
    );
  }

  const accessToken =
    await getAccessToken();

  const endpoint =
    `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(
      senderEmail
    )}/sendMail`;

  const response = await fetch(
    endpoint,
    {
      method: "POST",
      headers: {
        Authorization:
          `Bearer ${accessToken}`,
        "Content-Type":
          "application/json",
      },
      body: JSON.stringify({
        message: {
          subject: cleanSubject,
          body: {
            contentType:
              cleanHtml
                ? "HTML"
                : "Text",
            content:
              cleanHtml || cleanText,
          },
          toRecipients:
            recipients.map(
              (recipientEmail) => ({
                emailAddress: {
                  address:
                    recipientEmail,
                },
              })
            ),
        },
        saveToSentItems:
          Boolean(saveToSentItems),
      }),
    }
  );

  if (!response.ok) {
    const graphError =
      await readGraphError(response);

    throw new Error(
      `Microsoft Graph sendMail failed (${response.status} ${response.statusText}): ${graphError}`
    );
  }

  console.log(
    "Microsoft Graph email accepted:",
    {
      senderEmail,
      recipients,
      subject: cleanSubject,
      status: response.status,
    }
  );

  return {
    sent: true,
    accepted: true,
    status: response.status,
    senderEmail,
    recipients,
  };
};

const verifyEmailConfiguration = async () => {
  const {
    senderEmail,
    tenantId,
  } = getMicrosoftConfiguration();

  const accessToken =
    await getAccessToken();

  if (!accessToken) {
    throw new Error(
      "Microsoft Graph access token verification failed"
    );
  }

  return {
    configured: true,
    authenticated: true,
    senderEmail,
    tenantId,
  };
};

module.exports = {
  sendEmail,
  getAccessToken,
  verifyEmailConfiguration,
};
