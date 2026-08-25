import { useState } from 'react';
import { gql } from '@apollo/client';
import { useApolloClient } from '@apollo/client/react';

// Same failing resolver behind both fields. Only the schema's `!` differs.
const LOOSE = gql`
  query RiskLoose {
    board {
      id
      issues {
        id
        riskScore
      }
    }
  }
`;

const STRICT = gql`
  query RiskStrict {
    board {
      id
      issues {
        id
        riskScoreStrict
      }
    }
  }
`;

type Probe = { label: string; note: string; query: typeof LOOSE; errorPolicy: 'all' | 'none' };

const PROBES: Probe[] = [
  {
    label: 'riskScore · errorPolicy: all',
    note: 'Nullable field. One issue nulls out, the other eleven survive. HTTP 200.',
    query: LOOSE,
    errorPolicy: 'all',
  },
  {
    label: 'riskScoreStrict · errorPolicy: all',
    note: 'Non-null field. The error cannot stop at the field, so it climbs to the root: data is null. HTTP 200.',
    query: STRICT,
    errorPolicy: 'all',
  },
  {
    label: 'riskScore · errorPolicy: none (Apollo default)',
    note: 'The server sent eleven good issues. Apollo throws them away and hands you only the error.',
    query: LOOSE,
    errorPolicy: 'none',
  },
];

export function ErrorLab() {
  const client = useApolloClient();
  const [output, setOutput] = useState<string>('');
  const [running, setRunning] = useState<string>('');

  async function run(probe: Probe) {
    setRunning(probe.label);
    try {
      const result = await client.query({
        query: probe.query,
        errorPolicy: probe.errorPolicy,
        // Always hit the network so the Network tab has something to show.
        fetchPolicy: 'no-cache',
      });
      setOutput(
        JSON.stringify(
          { data: result.data, error: result.error ? String(result.error) : null },
          null,
          2,
        ),
      );
    } catch (thrown) {
      setOutput(`THREW (data discarded by errorPolicy: none)\n\n${String(thrown)}`);
    } finally {
      setRunning('');
    }
  }

  return (
    <section className="lab">
      <h2>Error lab</h2>
      <p className="muted">
        Every button below returns <strong>HTTP 200</strong>. Watch the Network tab while you
        click — the status column never changes, only the body does.
      </p>
      <div className="lab-buttons">
        {PROBES.map((probe) => (
          <button key={probe.label} onClick={() => run(probe)} disabled={running !== ''}>
            {probe.label}
          </button>
        ))}
      </div>
      {output && <pre className="lab-out">{output}</pre>}
    </section>
  );
}
