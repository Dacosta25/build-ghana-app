const SERVER_URL =
  import.meta.env.VITE_SOCKET_URL ||
  "http://localhost:5000";

export default function WorkerTable({
  filteredWorkers,
  setSelectedWorker,
  approveWorker,
  rejectWorker,
  markPaid,
}) {
  return (
    <div className="bg-white rounded-xl shadow mb-10">

      <div className="p-6 border-b">
        <h2 className="text-2xl font-bold">
          Worker Registrations
        </h2>
      </div>

      <div className="overflow-x-auto">

        <table className="w-full">

          <thead className="bg-gray-50">
            <tr>
              <th className="text-left p-4">Name</th>
              <th className="text-left p-4">Phone</th>
              <th className="text-left p-4">Email</th>
              <th className="text-left p-4">Profession</th>
              <th className="text-left p-4">Region</th>
              <th className="text-left p-4">Documents</th>
              <th className="text-left p-4">Action</th>
              <th className="text-left p-4">Status</th>
              <th className="text-left p-4">Payment</th>
            </tr>
          </thead>

          <tbody>

            {filteredWorkers.length > 0 ? (

              filteredWorkers.map((worker) => (

                <tr
                  key={worker._id}
                  className="border-t"
                >

                  <td className="p-4">
                    {worker.fullName}
                  </td>

                  <td className="p-4">
                    {worker.phone}
                  </td>

                  <td className="p-4">
                    <a
                      href={`mailto:${worker.email}`}
                      className="text-blue-600 hover:underline"
                    >
                      {worker.email}
                    </a>
                  </td>

                  <td className="p-4">
                    {worker.profession}
                  </td>

                  <td className="p-4">
                    {worker.region}
                  </td>

                  {/* Documents */}
                  <td className="p-4 space-x-2">

                    {worker.passportPhoto && (
                      <a
                       href={`${SERVER_URL}/uploads/${worker.passportPhoto}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded"
                      >
                        Passport
                      </a>
                    )}

                    {worker.ghanaCardPhoto && (
                      <a
                        href={`${SERVER_URL}/uploads/${worker.ghanaCardPhoto}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded"
                      >
                        Ghana Card
                      </a>
                    )}

                  </td>

                  {/* Action */}
                  <td className="p-4 space-x-2">

                    <button
                      onClick={() => setSelectedWorker(worker)}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded"
                    >
                      Details
                    </button>

                    <button
                      onClick={() => approveWorker(worker._id)}
                      className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded"
                    >
                      Approve
                    </button>

                    <button
                      onClick={() => rejectWorker(worker._id)}
                      className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded"
                    >
                      Reject
                    </button>

                  </td>

                  {/* Status */}
                  <td className="p-4">
                    <span
                      className={`font-semibold ${
                        worker.status === "Approved"
                          ? "text-green-600"
                          : worker.status === "Rejected"
                          ? "text-red-600"
                          : "text-yellow-600"
                      }`}
                    >
                      {worker.status}
                    </span>
                  </td>

                  {/* Payment */}
                  <td className="p-4">
                    {worker.feePaid ? (
                      <span className="text-green-600 font-semibold">
                        Paid
                      </span>
                    ) : (
                      <button
                        onClick={() =>
                          markPaid(
                            "workers",
                            worker._id
                          )
                        }
                        className="bg-yellow-600 hover:bg-yellow-700 text-white px-3 py-1 rounded"
                      >
                        Mark Paid
                      </button>
                    )}
                  </td>

                </tr>
              ))

            ) : (

              <tr>
                <td
                  colSpan="9"
                  className="p-8 text-center text-gray-500"
                >
                  No worker registrations found.
                </td>
              </tr>

            )}

          </tbody>

        </table>

      </div>

    </div>
  );
}