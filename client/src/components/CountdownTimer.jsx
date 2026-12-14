import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { getTimeRemaining } from '../utils/format';

export default function CountdownTimer({ endDate, startDate, status, compact = false }) {
  const target = status === 'upcoming' && startDate ? startDate : endDate;
  const [time, setTime] = useState(() => getTimeRemaining(target));

  useEffect(() => {
    setTime(getTimeRemaining(target));
    const timer = setInterval(() => {
      setTime(getTimeRemaining(target));
    }, 1000);
    return () => clearInterval(timer);
  }, [target]);

  if (status === 'completed' || status === 'cancelled') {
    return (
      <span className="mono" style={{ fontSize: compact ? '0.78rem' : '0.88rem', color: 'var(--text-muted)' }}>
        {status === 'cancelled' ? 'Cancelled' : 'Closed'}
      </span>
    );
  }

  const isUrgent = status === 'active' && time.totalMs > 0 && time.totalMs < 3600 * 1000;

  return (
    <span
      className="mono"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        fontSize: compact ? '0.78rem' : '0.9rem',
        fontWeight: 600,
        color: isUrgent ? 'var(--danger)' : status === 'upcoming' ? '#4338ca' : 'var(--text)',
      }}
    >
      <Clock size={compact ? 13 : 15} />
      {status === 'upcoming' ? `Starts in ${time.text}` : time.text}
    </span>
  );
}
