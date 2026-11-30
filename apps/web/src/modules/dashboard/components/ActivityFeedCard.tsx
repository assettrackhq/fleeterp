import type { Dashboard } from '@fleeterp/contracts';
import { Link } from '@tanstack/react-router';
import { formatDateTime } from '@/modules/field/utils/format';
import { inSentence } from '@/modules/object-metadata/utils/inSentence';
import { ACTION_LABEL } from '../../activity-log/utils/actionLabel';
import { DashboardCard } from './DashboardCard';

/**
 * What changed last, across every object. A deleted record keeps its line —
 * a history that hides its deletions is the one nobody can audit — but it is
 * no longer a link, because there is nothing left to open. Once the record
 * itself is gone its name went with it, and the line says so instead.
 */
export const ActivityFeedCard = ({
  recentActivity,
}: {
  recentActivity: Dashboard['recentActivity'];
}) => (
  <DashboardCard icon="History" title="Latest activity">
    {recentActivity.length === 0 ? (
      <p className="py-6 text-center text-sm text-muted-foreground">
        Nothing has been changed yet
      </p>
    ) : (
      <ul className="space-y-2.5">
        {recentActivity.map((entry) => (
          <li className="flex items-baseline gap-2 text-sm" key={entry.id}>
            <span className="min-w-0 flex-1 truncate">
              <span className="text-muted-foreground">
                {entry.actorName ?? 'Someone'} {ACTION_LABEL[entry.action]}{' '}
                {inSentence(entry.objectLabel)}{' '}
              </span>
              {entry.recordLabel === null ? (
                entry.action === 'deleted' ? null : (
                  <span className="text-muted-foreground">· since deleted</span>
                )
              ) : entry.action === 'deleted' ? (
                <span>{entry.recordLabel}</span>
              ) : (
                <Link
                  className="hover:text-primary"
                  params={{
                    objectSlug: entry.objectName,
                    recordId: entry.recordId,
                  }}
                  to="/$objectSlug/$recordId"
                >
                  {entry.recordLabel}
                </Link>
              )}
            </span>

            <span className="shrink-0 text-xs text-muted-foreground">
              {formatDateTime(entry.at)}
            </span>
          </li>
        ))}
      </ul>
    )}
  </DashboardCard>
);
