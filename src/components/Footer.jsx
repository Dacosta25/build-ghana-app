import logo from "../assets/gobuildghLogo.png";

export default function Footer() {
  return (
    <footer className="mt-16 bg-gray-900 text-white">
      <div className="mx-auto max-w-6xl px-6 py-12">
        {/* Logo */}
        <div className="mb-6 flex justify-center">
          <img
            src={logo}
            alt="GoBuild Ghana"
            className="h-32 w-auto rounded-lg bg-white p-2"
          />
        </div>

        {/* Mission statement */}
        <div className="mx-auto max-w-3xl text-center">
          <p className="leading-relaxed text-gray-300">
            GoBuild Ghana connects diasporans with verified
            Ghanaian construction professionals through
            transparent project management, worker verification,
            project supervision and regular construction updates.
          </p>
        </div>

        {/* Contact information */}
        <div className="mt-10 grid gap-8 text-center md:grid-cols-3">
          <div>
            <h3 className="mb-2 font-semibold text-yellow-500">
              Email
            </h3>

            <a
              href="mailto:info@gobuildghana.com"
              className="text-gray-400 transition hover:text-white hover:underline"
            >
              info@gobuildghana.com
            </a>
          </div>

          <div>
            <h3 className="mb-2 font-semibold text-yellow-500">
              Phone
            </h3>

            <div className="flex flex-col items-center gap-1 text-gray-400">
              <a
                href="tel:+447365902729"
                className="transition hover:text-white hover:underline"
              >
                +44 7365 902729
              </a>

              <a
                href="tel:+233535694131"
                className="transition hover:text-white hover:underline"
              >
                +233 53 569 4131
              </a>
            </div>
          </div>

          <div>
            <h3 className="mb-2 font-semibold text-yellow-500">
              Location
            </h3>

            <p className="text-gray-400">
              Northampton, United Kingdom
            </p>
          </div>
        </div>

        {/* Divider */}
        <div className="mt-10 border-t border-gray-700 pt-6 text-center">
          <p className="text-sm text-gray-400">
            Trusted Diaspora Home Construction
          </p>

          <p className="mt-2 text-sm text-gray-500">
            © 2026 GoBuild Ghana. All Rights Reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}