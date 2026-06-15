import React, { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";

function DemandesVisite() {
  const { visitRequests, fetchMyVisitRequests } = useAuth();
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    const run = async () => {
      const result = await fetchMyVisitRequests();
      if (!result.success) {
        setFeedback(result.error);
      }
    };
    run();
  }, []);

  return (
    <div className="container py-4">
      <h2>Mes demandes de visite</h2>
      {feedback && <div className="alert alert-warning">{feedback}</div>}
      {!visitRequests.length && <p>Aucune demande enregistree pour ce compte.</p>}
      <div className="row g-3">
        {visitRequests.map((request) => (
          <div className="col-md-6" key={request.id}>
            <div className="card">
              <div className="card-body">
                <p className="mb-1"><strong>Guide:</strong> {request.guideId}</p>
                <p className="mb-1"><strong>Date:</strong> {request.dateVisite}</p>
                <p className="mb-1"><strong>Duree:</strong> {request.dureeVisite || "—"} {request.dureeUnite || ""}</p>
                <p className="mb-1"><strong>Date de fin:</strong> {request.dateFinVisite || "—"}</p>
                <p className="mb-1"><strong>Raison:</strong> {request.raisonVisite || "—"}</p>
                <p className="mb-0"><strong>Statut:</strong> {request.statut}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default DemandesVisite;
