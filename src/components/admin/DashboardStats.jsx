export default function DashboardStats({
  diaspora,
  workers,
}) {
  const pendingApprovals =
    diaspora.filter(
      (person) => person.status === "Pending"
    ).length +
    workers.filter(
      (worker) => worker.status === "Pending"
    ).length;

  return (
    <>
      {/* Summary Cards */}
      <div className="grid md:grid-cols-4 gap-6 mb-10">

        <div className="bg-white rounded-xl shadow p-6">
          <h3 className="text-gray-500">
            Diaspora Members
          </h3>

          <p className="text-4xl font-bold text-yellow-600 mt-2">
            {diaspora.length}
          </p>
        </div>

        <div className="bg-white rounded-xl shadow p-6">
          <h3 className="text-gray-500">
            Registered Workers
          </h3>

          <p className="text-4xl font-bold text-green-600 mt-2">
            {workers.length}
          </p>
        </div>

        <div className="bg-white rounded-xl shadow p-6">
          <h3 className="text-gray-500">
            Pending Approvals
          </h3>

          <p className="text-4xl font-bold text-red-600 mt-2">
            {pendingApprovals}
          </p>
        </div>

        <div className="bg-white rounded-xl shadow p-6">
          <h3 className="text-gray-500">
            Active Projects
          </h3>

          <p className="text-4xl font-bold text-blue-600 mt-2">
            8
          </p>
        </div>

      </div>

      {/* Revenue Section */}
      <div className="grid md:grid-cols-3 gap-6 mb-10">

        <div className="bg-white rounded-xl shadow p-6">
          <h3 className="font-semibold text-gray-700">
            Diaspora Registration Revenue
          </h3>

          <p className="text-3xl font-bold text-green-700 mt-3">
            ₵25,000
          </p>
        </div>

        <div className="bg-white rounded-xl shadow p-6">
          <h3 className="font-semibold text-gray-700">
            Worker Verification Revenue
          </h3>

          <p className="text-3xl font-bold text-green-700 mt-3">
            ₵12,000
          </p>
        </div>

        <div className="bg-white rounded-xl shadow p-6">
          <h3 className="font-semibold text-gray-700">
            Commission Revenue
          </h3>

          <p className="text-3xl font-bold text-green-700 mt-3">
            ₵80,000
          </p>
        </div>

      </div>
    </>
  );
}