import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';

type Team = {
  name: string;
  members: string[];
};

export default function Teams() {
  const [teams, setTeams] = useState<Team[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    getJson<{ teams: Team[] }>('/api/teams')
      .then((data) => {
        if (active) setTeams(data.teams);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <CapabilityCard
      title="Teams"
      description="Manage teams and members."
      loading={teams === null && !error}
      error={error ? 'Unable to load teams.' : undefined}
      empty={teams?.length === 0}
      emptyText="No teams yet."
    >
      <ul className="list-unstyled">
        {teams?.map((team) => (
          <li key={team.name}>
            {team.name}: {team.members.join(', ')}
          </li>
        ))}
      </ul>
    </CapabilityCard>
  );
}
