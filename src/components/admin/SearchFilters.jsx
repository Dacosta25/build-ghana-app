export default function SearchFilters({
  searchTerm,
  setSearchTerm,
  statusFilter,
  setStatusFilter,
  clearFilters,
}) {
  return (
    <div className="bg-white rounded-xl shadow p-4 mb-6 flex flex-col md:flex-row gap-4">

      <input
        type="text"
        placeholder="Search by name, email, phone..."
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        className="border p-3 rounded-lg flex-1"
      />

      <select
        value={statusFilter}
        onChange={(e) => setStatusFilter(e.target.value)}
        className="border p-3 rounded-lg"
      >
        <option value="All">All</option>
        <option value="Pending">Pending</option>
        <option value="Approved">Approved</option>
        <option value="Rejected">Rejected</option>
      </select>

      {(searchTerm || statusFilter !== "All") && (
        <button
          onClick={clearFilters}
          className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-3 rounded-lg"
        >
          Clear Filters
        </button>
      )}

    </div>
  );
}