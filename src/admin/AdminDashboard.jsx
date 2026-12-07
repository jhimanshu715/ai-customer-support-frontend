
import { useEffect, useState } from "react";
import api from "../services/api";
import "./AdminDashboard.css";

function AdminDashboard() {
  const [faqs, setFaqs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [statistics, setStatistics] = useState({
    totalFaqs: 0,
    syncedFaqs: 0,
    failedFaqs: 0
  });

  const [showFaqForm, setShowFaqForm] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [editingFaqId, setEditingFaqId] = useState(null);

  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  const pageSize = 5;

  useEffect(() => {
    fetchFaqs();
  }, []);

  const fetchFaqs = async (page = currentPage) => {
    try {
      setLoading(true);

      const response = await api.get(
        `/faqs/admin?page=${page}&size=${pageSize}`
      );

      setFaqs(response.data.content);
      setCurrentPage(response.data.number);
      setTotalPages(response.data.totalPages);
      setTotalElements(response.data.totalElements);

      const statsResponse = await api.get("/faqs/admin/statistics");
      setStatistics(statsResponse.data);
    } catch (error) {
      console.error("Failed to fetch FAQs:", error);
    } finally {
      setLoading(false);
    }
  };

  const handlePageChange = (page) => {
    if (page >= 0 && page < totalPages) {
      fetchFaqs(page);
    }
  };

  const handleDeleteFaq = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this FAQ?"
    );

    if (!confirmed) return;

    try {
      await api.delete(`/faqs/${id}`);

      const updatedTotal = totalElements - 1;
      const updatedTotalPages = Math.ceil(updatedTotal / pageSize);
      const nextPage = Math.min(
        currentPage,
        Math.max(0, updatedTotalPages - 1)
      );

      await fetchFaqs(nextPage);
    } catch (error) {
      console.error("Failed to delete FAQ:", error);
      alert("Failed to delete FAQ.");
    }
  };

  const handleEditFaq = (faq) => {
    setEditingFaqId(faq.id);
    setQuestion(faq.question);
    setAnswer(faq.answer);
    setShowFaqForm(true);
  };

  const handleAddFaq = async (event) => {
    event.preventDefault();

    try {
      await api.post("/faqs", {
        question: question,
        answer: answer
      });

      setQuestion("");
      setAnswer("");
      setShowFaqForm(false);
      setEditingFaqId(null);

      const newTotalPages = Math.ceil(
        (totalElements + 1) / pageSize
      );

      await fetchFaqs(Math.max(0, newTotalPages - 1));

      alert("FAQ added successfully!");
    } catch (error) {
      console.error("Failed to add FAQ:", error);
      alert("Failed to add FAQ.");
    }
  };

  const handleUpdateFaq = async (event) => {
    event.preventDefault();

    try {
      await api.put(`/faqs/${editingFaqId}`, {
        question: question,
        answer: answer
      });

      setQuestion("");
      setAnswer("");
      setShowFaqForm(false);
      setEditingFaqId(null);

      await fetchFaqs();

      alert("FAQ updated successfully!");
    } catch (error) {
      console.error("Failed to update FAQ:", error);
      alert("Failed to update FAQ.");
    }
  };

  const handleCancelForm = () => {
    setShowFaqForm(false);
    setEditingFaqId(null);
    setQuestion("");
    setAnswer("");
  };

  const totalFaqs = statistics.totalFaqs;
  const syncedFaqs = statistics.syncedFaqs;
  const failedFaqs = statistics.failedFaqs;

  return (
    <div className="admin-dashboard">
      <aside className="admin-sidebar">
        <h2>AI Support</h2>

        <nav>
          <div className="admin-menu-item active">Dashboard</div>
          <div className="admin-menu-item">Manage FAQs</div>
        </nav>
      </aside>

      <main className="admin-main">
        <header className="admin-header">
          <h1>Admin Dashboard</h1>
          <span>Admin Panel</span>
        </header>

        <section className="admin-content">
          <h2>Welcome to AI Customer Support</h2>
          <p>Manage your customer support system from here.</p>

          {loading ? (
            <p>Loading statistics...</p>
          ) : (
            <div className="stats-container">
              <div className="stat-card">
                <h3>Total FAQs</h3>
                <h2>{totalFaqs}</h2>
              </div>

              <div className="stat-card">
                <h3>Synced FAQs</h3>
                <h2>{syncedFaqs}</h2>
              </div>

              <div className="stat-card">
                <h3>Failed FAQs</h3>
                <h2>{failedFaqs}</h2>
              </div>
            </div>
          )}

          <div className="faq-section">
            <div className="faq-section-header">
              <h2>Manage FAQs</h2>

              <button
                className="add-faq-btn"
                onClick={() => {
                  handleCancelForm();
                  setShowFaqForm(true);
                }}
              >
                + Add New FAQ
              </button>
            </div>

            {showFaqForm && (
              <form
                className="faq-form"
                onSubmit={
                  editingFaqId ? handleUpdateFaq : handleAddFaq
                }
              >
                <h3>
                  {editingFaqId ? "Edit FAQ" : "Add New FAQ"}
                </h3>

                <label>Question</label>
                <input
                  type="text"
                  placeholder="Enter FAQ question"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  required
                />

                <label>Answer</label>
                <textarea
                  placeholder="Enter FAQ answer"
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  rows="4"
                  required
                />

                <div className="faq-form-actions">
                  <button type="submit" className="add-faq-btn">
                    {editingFaqId ? "Update FAQ" : "Save FAQ"}
                  </button>

                  <button
                    type="button"
                    className="cancel-btn"
                    onClick={handleCancelForm}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {loading ? (
              <p>Loading FAQs...</p>
            ) : (
              <>
                <table className="faq-table">
                  <thead>
                    <tr>
                      <th>S.No.</th>
                      <th>ID</th>
                      <th>Question</th>
                      <th>Sync Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {faqs.length === 0 ? (
                      <tr>
                        <td colSpan="5">No FAQs found.</td>
                      </tr>
                    ) : (
                      faqs.map((faq, index) => (
                        <tr key={faq.id}>
                          <td>
                            {currentPage * pageSize + index + 1}
                          </td>

                          <td>{faq.id}</td>
                          <td>{faq.question}</td>

                          <td>
                            <span
                              className={`sync-status ${faq.syncStatus.toLowerCase()}`}
                            >
                              {faq.syncStatus}
                            </span>
                          </td>

                          <td>
                            <button
                              className="edit-btn"
                              onClick={() => handleEditFaq(faq)}
                            >
                              Edit
                            </button>

                            <button
                              className="delete-btn"
                              onClick={() => handleDeleteFaq(faq.id)}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>

                <div className="pagination">
                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 0 || loading}
                  >
                    Previous
                  </button>

                  <span>
                    Page {currentPage + 1} of {totalPages}
                  </span>

                  <button
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={
                      currentPage >= totalPages - 1 || loading
                    }
                  >
                    Next
                  </button>
                </div>

                <p className="pagination-info">
                  Showing{" "}
                  {totalElements === 0
                    ? 0
                    : currentPage * pageSize + 1}
                  {" - "}
                  {currentPage * pageSize + faqs.length}
                  {" of "}
                  {totalElements} FAQs
                </p>
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

export default AdminDashboard;
