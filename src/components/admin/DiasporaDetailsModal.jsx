const SERVER_URL =
  import.meta.env.VITE_SOCKET_URL ||
  "http://localhost:5000";

export default function DiasporaDetailsModal({
  selectedPerson,
  setSelectedPerson,
}) {
  if (!selectedPerson) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">

      <div className="bg-white rounded-xl p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">

        <h2 className="text-2xl font-bold mb-4">
          Diaspora Registration Details
        </h2>

        <div className="space-y-3">

          <p>
            <strong>Name:</strong>{" "}
            {selectedPerson.fullName}
          </p>

          <p>
            <strong>Phone:</strong>{" "}
            {selectedPerson.phone}
          </p>

          <p>
            <strong>Email:</strong>{" "}
            {selectedPerson.email}
          </p>

          <p>
            <strong>Country:</strong>{" "}
            {selectedPerson.country}
          </p>

          <p>
            <strong>City:</strong>{" "}
            {selectedPerson.city}
          </p>

          <p>
            <strong>Project Location:</strong>{" "}
            {selectedPerson.projectLocation}
          </p>

          <p>
            <strong>Project Type:</strong>{" "}
            {selectedPerson.reasonForJoining}
          </p>

          <p>
            <strong>Status:</strong>{" "}
            {selectedPerson.status}
          </p>

          <p>
            <strong>Payment:</strong>{" "}
            {selectedPerson.paymentStatus}
          </p>

          {selectedPerson.profilePhoto && (
            <a
              href={`${SERVER_URL}/uploads/${selectedPerson.profilePhoto}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block bg-blue-600 text-white px-4 py-2 rounded"
            >
              View Profile Photo
            </a>
          )}

        </div>

        <button
          onClick={() => setSelectedPerson(null)}
          className="mt-5 bg-red-600 text-white px-4 py-2 rounded"
        >
          Close
        </button>

      </div>

    </div>
  );
}