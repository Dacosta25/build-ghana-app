import { Link } from "react-router-dom";
import logo from "../assets/gobuildghLogo.png";

export default function Navbar() {
  return (
    <nav className="bg-white shadow-sm fixed top-0 left-0 w-full z-50">
      <div className="max-w-7xl mx-auto px-6 py-3 flex justify-between items-center">

        {/* Logo */}
        <Link
          to="/"
          className="flex items-center gap-3"
        >
          <img
            src={logo}
            alt="GoBuild Ghana"
            className="h-14 w-auto rounded"
          />

          <div>
            <h1 className="text-xl font-bold text-green-700">
              GoBuild Ghana
            </h1>

            <p className="text-xs text-gray-500">
              Trusted Diaspora Home Construction
            </p>
          </div>
        </Link>

        {/* Navigation */}
        <div className="flex items-center gap-6">

          <Link
            to="/"
            className="hover:text-yellow-600 font-medium"
          >
            Home
          </Link>

          <Link
            to="/diaspora-register"
            className="hover:text-yellow-600 font-medium"
          >
            Diaspora
          </Link>

          <Link
            to="/worker-register"
            className="hover:text-yellow-600 font-medium"
          >
            Workers
          </Link>

        </div>

      </div>
    </nav>
  );
}