import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';

type Suggestion = {
  title: string;
  reason: string;
};

export default function Workouts() {
  const [suggestions, setSuggestions] = useState<Suggestion[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    getJson<{ suggestions: Suggestion[] }>('/api/workouts/suggestions/mona%40example.com')
      .then((data) => {
        if (active) setSuggestions(data.suggestions);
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
      title="Workout suggestions"
      description="Recommend workouts from activity patterns."
      loading={suggestions === null && !error}
      error={error ? 'Unable to load workout suggestions.' : undefined}
      empty={suggestions?.length === 0}
      emptyText="No workout suggestions yet."
    >
      <ul className="list-unstyled">
        {suggestions?.map((suggestion) => (
          <li key={suggestion.title}>
            <strong>{suggestion.title}</strong>: {suggestion.reason}
          </li>
        ))}
      </ul>
    </CapabilityCard>
  );
}
