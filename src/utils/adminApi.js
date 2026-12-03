export const adminFetch = async (
  url,
  options = {}
) => {
  const adminToken =
    localStorage.getItem("adminToken");

  if (!adminToken) {
    localStorage.removeItem("admin");

    window.location.href =
      "/admin/login";

    throw new Error(
      "Administrator authentication required"
    );
  }

  const isFormData =
    options.body instanceof FormData;

  const response = await fetch(url, {
    ...options,

    headers: {
      /*
       * Do not set Content-Type manually for FormData.
       * The browser needs to add the multipart boundary.
       */
      ...(
        options.body &&
        !isFormData
          ? {
              "Content-Type":
                "application/json",
            }
          : {}
      ),

      /*
       * Preserve any headers supplied by the
       * calling component.
       */
      ...options.headers,

      /*
       * Add the Admin JWT to every request.
       */
      Authorization:
        `Bearer ${adminToken}`,
    },
  });

  const contentType =
    response.headers.get(
      "content-type"
    );

  let data = null;

  if (
    contentType?.includes(
      "application/json"
    )
  ) {
    data = await response.json();
  } else {
    const text = await response.text();

    data = text
      ? {
          message: text,
        }
      : null;
  }

  if (!response.ok) {
    if (
      response.status === 401 ||
      response.status === 403
    ) {
      localStorage.removeItem(
        "adminToken"
      );

      localStorage.removeItem("admin");

      window.location.href =
        "/admin/login";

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