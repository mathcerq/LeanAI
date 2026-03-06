"use client";

import { useState } from "react";

const defaultTeams = [
  { id: "team-marketing", name: "Marketing" },
  { id: "team-finance", name: "Finance" },
  { id: "team-regulatory", name: "Regulatory" },
  { id: "team-tech", name: "Technology" },
  { id: "team-ops", name: "Operations" },
];

export const InitiativeParticipationPanel = ({
  onJoin,
}: {
  onJoin: (teamId: string, stage: string) => void;
}) => {
  const [teamId, setTeamId] = useState(defaultTeams[0].id);
  const [stage, setStage] = useState("Technical implementation");

  return (
    <section className="section-card p-4">
      <h3 className="text-lg font-semibold mb-3">Initiative board participation</h3>
      <div className="grid gap-3 lg:grid-cols-[1fr_1fr_auto]">
        <select className="form-input" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
          {defaultTeams.map((team) => (
            <option key={team.id} value={team.id}>
              {team.name}
            </option>
          ))}
        </select>
        <input className="form-input" value={stage} onChange={(e) => setStage(e.target.value)} placeholder="Participation stage" />
        <button className="btn btn-primary" onClick={() => onJoin(teamId, stage)}>
          Join initiative
        </button>
      </div>
    </section>
  );
};
