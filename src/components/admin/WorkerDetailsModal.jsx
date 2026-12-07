const SERVER_URL =
  import.meta.env.VITE_SOCKET_URL ||
  "http://localhost:5000";

export default function WorkerDetailsModal({
  selectedWorker,
  setSelectedWorker,
}) {
  if (!selectedWorker) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">

      <div className="bg-white rounded-xl p-6 max-w-3xl w-full max-h-[90vh] overflow-y-auto">

        <h2 className="text-2xl font-bold mb-4">
          Worker Registration Details
        </h2>

        <div className="space-y-3">

          <p>
            <strong>Name:</strong>{" "}
            {selectedWorker.fullName}
          </p>

          <p>
            <strong>Phone:</strong>{" "}
            {selectedWorker.phone}
          </p>

          <p>
            <strong>Alt Phone:</strong>{" "}
            {selectedWorker.altPhone}
          </p>

          <p>
            <strong>Email:</strong>{" "}
            {selectedWorker.email}
          </p>

          <p>
            <strong>Profession:</strong>{" "}
            {selectedWorker.profession}
          </p>

          <p>
            <strong>Experience:</strong>{" "}
            {selectedWorker.yearsOfExperience} years
          </p>

          <p>
            <strong>Region:</strong>{" "}
            {selectedWorker.region}
          </p>

          <p>
            <strong>City:</strong>{" "}
            {selectedWorker.city}
          </p>

          <p>
            <strong>Address:</strong>{" "}
            {selectedWorker.address}
          </p>

          <p>
            <strong>Bio:</strong>{" "}
            {selectedWorker.bio}
          </p>

          <p>
            <strong>Referee 1:</strong>{" "}
            {selectedWorker.refereeOneName}
            {" - "}
            {selectedWorker.refereeOnePhone}
          </p>

          <p>
            <strong>Referee 2:</strong>{" "}
            {selectedWorker.refereeTwoName}
            {" - "}
            {selectedWorker.refereeTwoPhone}
          </p>

          <div className="flex gap-3 flex-wrap">

            {selectedWorker.passportPhoto && (
              <a
                href={`${SERVER_URL}/uploads/${selectedWorker.passportPhoto}`}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-blue-600 text-white px-4 py-2 rounded"
              >
                Passport Photo
              </a>
            )}

            {selectedWorker.ghanaCardPhoto && (
              <a
                href={`${SERVER_URL}/uploads/${selectedWorker.ghanaCardPhoto}`}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-green-600 text-white px-4 py-2 rounded"
              >
                Ghana Card
              </a>
            )}

          </div>

        </div>

        <button
          onClick={() => setSelectedWorker(null)}
          className="mt-5 bg-red-600 text-white px-4 py-2 rounded"
        >
          Close
        </button>

      </div>

    </div>
  );
}