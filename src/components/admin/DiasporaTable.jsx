const SERVER_URL =
  import.meta.env.VITE_SOCKET_URL ||
  "http://localhost:5000";

export default function DiasporaTable({
  filteredDiaspora,
  setSelectedPerson,
  approveDiaspora,
  rejectDiaspora,
  markPaid,
}) {
  return (
    <div className="bg-white rounded-xl shadow mb-10">
      <div className="p-6 border-b">
        <h2 className="text-2xl font-bold">
          Diaspora Registrations
        </h2>
      </div>

      <div className="overflow-x-auto">

        <table className="w-full">

          <thead className="bg-gray-50">
            <tr>
              <th className="text-left p-4">Name</th>
              <th className="text-left p-4">Phone</th>
              <th className="text-left p-4">Email</th>
              <th className="text-left p-4">Country</th>
              <th className="text-left p-4">Project</th>
              <th className="text-left p-4">Fee Paid</th>
              <th className="text-left p-4">Documents</th>
              <th className="text-left p-4">Action</th>
              <th className="text-left p-4">Status</th>
              <th className="text-left p-4">Payment</th>
            </tr>
          </thead>

          <tbody>

            {filteredDiaspora.length > 0 ? (

              filteredDiaspora.map((person) => (

                <tr
                  key={person._id}
                  className="border-t"
                >

                  <td className="p-4">
                    {person.fullName}
                  </td>

                  <td className="p-4">
                    {person.phone}
                  </td>

                  <td className="p-4">
                    <a
                      href={`mailto:${person.email}`}
                      className="text-blue-600 hover:underline"
                    >
                      {person.email}
                    </a>
                  </td>

                  <td className="p-4">
                    {person.country}
                  </td>

                  <td className="p-4">
                    {person.reasonForJoining}
                  </td>

                  <td className="p-4">
                    {person.feePaid ? "Yes" : "No"}
                  </td>

                  <td className="p-4">
                    {person.profilePhoto ? (
                      <a
                        href={`${SERVER_URL}/uploads/${person.profilePhoto}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded"
                      >
                        View Photo
                      </a>
                    ) : (
                      <span className="text-gray-500">
                        No Photo
                      </span>
                    )}
                  </td>

                  <td className="p-4 space-x-2">

                    <button
                      onClick={() =>
                        setSelectedPerson(person)
                      }
                      className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded"
                    >
                      Details
                    </button>

                    <button
                      onClick={() =>
                        approveDiaspora(person._id)
                      }
                      className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded"
                    >
                      Approve
                    </button>

                    <button
                      onClick={() =>
                        rejectDiaspora(person._id)
                      }
                      className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded"
                    >
                      Reject
                    </button>

                  </td>

                  <td className="p-4">
                    <span
                      className={`font-semibold ${
                        person.status === "Approved"
                          ? "text-green-600"
                          : person.status === "Rejected"
                          ? "text-red-600"
                          : "text-yellow-600"
                      }`}
                    >
                      {person.status}
                    </span>
                  </td>

                  <td className="p-4">
                    {person.feePaid ? (
                      <span className="text-green-600 font-semibold">
                        Paid
                      </span>
                    ) : (
                      <button
                        onClick={() =>
                          markPaid(
                            "diaspora",
                            person._id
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
                  colSpan="10"
                  className="p-8 text-center text-gray-500"
                >
                  No diaspora registrations found.
                </td>
              </tr>

            )}

          </tbody>

        </table>

      </div>
    </div>
  );
}