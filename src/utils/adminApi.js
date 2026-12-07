const API_URL = (
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api"
).replace(/\/$/, "");

const buildRequestUrl = (url) => {
  if (
    url.startsWith("http://") ||
    url.startsWith("https://")
  ) {
    return url;
  }

  const relativePath = url.startsWith("/")
    ? url
    : `/${url}`;

  return `${API_URL}${relativePath}`;
};

const clearAdminSession = () => {
  localStorage.removeItem("adminToken");
  localStorage.removeItem("admin");
};

export const adminFetch = async (
  url,
  options = {}
) => {
  const adminToken =
    localStorage.getItem("adminToken");

  if (!adminToken) {
    clearAdminSession();
    window.location.assign("/admin/login");

    throw new Error(
      "Administrator authentication required"
    );
  }

  const requestUrl = buildRequestUrl(url);
  const isFormData =
    options.body instanceof FormData;

  const headers = {
    Accept: "application/json",

    ...(
      options.body &&
      !isFormData
        ? {
            "Content-Type":
              "application/json",
          }
        : {}
    ),

    ...options.headers,

    Authorization:
      `Bearer ${adminToken}`,
  };

  let response;

  try {
    response = await fetch(requestUrl, {
      ...options,
      headers,
    });
  } catch (error) {
    console.error(
      "Administrator API network error:",
      {
        url: requestUrl,
        message: error.message,
      }
    );

    throw new Error(
      "Unable to connect to the server. Please try again."
    );
  }

  const contentType =
    response.headers.get("content-type") || "";

  let data = null;

  if (response.status !== 204) {
    if (
      contentType.includes(
        "application/json"
      )
    ) {
      try {
        data = await response.json();
      } catch {
        data = null;
      }
    } else {
      const text = await response.text();

      data = text
        ? {
            message: text,
          }
        : null;
    }
  }

  if (!response.ok) {
    if (
      response.status === 401 ||
      response.status === 403
    ) {
      clearAdminSession();
      window.location.assign("/admin/login");

      throw new Error(
        data?.message ||
          "Your administrator session has expired"
      );
    }

    throw new Error(
      data?.message ||
        `Administrator request failed with status ${response.status}`
    );
  }

  return data;
};
