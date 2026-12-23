import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, Link, useNavigate } from '@tanstack/react-router';
import {
  ChevronLeftIcon,
  CopyIcon,
  MoreHorizontalIcon,
  Trash2Icon,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { orpc } from '@/lib/orpc';
import { recordLabel } from '@/modules/object-metadata/utils/recordLabel';
import { DeleteRecordsDialog } from '@/modules/record-mutations/components/DeleteRecordsDialog';
import { useUpdateRecord } from '@/modules/record-mutations/hooks/useUpdateRecord';
import { Badge } from '@/ui/data-display/badge';
import { Button } from '@/ui/input/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/ui/overlay/dropdownMenu';
import { RecordActivityPanel } from '../../activity-log/components/RecordActivityPanel';
import { useObjectMetadata } from '../../object-metadata/hooks/useObjectMetadata';
import { useRecordPermissions } from '../../permissions/hooks/useRecordPermissions';
import { RecordDetailActions } from '../record-actions/components/RecordDetailActions';
import { LinkedRecordCard } from './components/LinkedRecordCard';
import { RecordFieldList } from './components/RecordFieldList';
import { RelatedRecordList } from './components/RelatedRecordList';
import { RelatedRecordTable } from './components/RelatedRecordTable';
import { useInverseRelations } from './hooks/useInverseRelations';
import { useLinkedRecords } from './hooks/useLinkedRecords';

const route = getRouteApi('/_app/$objectSlug/$recordId');

/**
 * Every detail screen in the application, for the same reason the index page is
 * every list screen: the fields come from metadata and each one renders through
 * the field type registry.
 */
export const RecordDetailPage = () => {
  const { objectSlug, recordId } = route.useParams();
  const navigate = useNavigate();
  const object = useObjectMetadata(objectSlug);
  const { canUpdate, canDelete } = useRecordPermissions(object.namePlural);
  const updateRecord = useUpdateRecord();
  const relations = useInverseRelations(object);
  const [isDeleting, setIsDeleting] = useState(false);

  const { data: record } = useSuspenseQuery(
    orpc.records.get.queryOptions({
      input: { objectName: object.namePlural, recordId },
    }),
  );

  const linkedRecords = useLinkedRecords(object, record);
  const title = recordLabel(object, record, recordId);
  const recordNumber = record.recordNumber;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* The verbs wrap onto their own line when the title and the two icon
          buttons have taken the width — an object with three actions would
          otherwise squeeze the record's name to nothing. */}
      <header className="flex min-h-control flex-wrap items-center gap-2 sm:gap-3">
        <Button asChild size="icon-sm" variant="ghost">
          <Link
            aria-label={`Back to ${object.labelPlural}`}
            params={{ objectSlug }}
            to="/$objectSlug"
          >
            <ChevronLeftIcon />
          </Link>
        </Button>

        {/* A floor under the title, so the verbs are what moves to the next
            line on a phone, not the name that gets squeezed. */}
        <div className="min-w-48 flex-1">
          <p className="text-caption text-muted-foreground">
            {object.labelSingular}
          </p>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {/* A phone has room for one line of a customer's full legal name
                and little else, so there it wraps rather than being cut. */}
            <h1 className="truncate text-title font-semibold tracking-tight max-sm:overflow-visible max-sm:whitespace-normal max-sm:break-words">
              {title}
            </h1>
            {/* Not twice, for an object whose name is its number. */}
            {typeof recordNumber === 'string' && recordNumber !== title && (
              <Badge variant="muted">{recordNumber}</Badge>
            )}
          </div>
        </div>

        <RecordDetailActions
          objectName={object.namePlural}
          record={{ ...record, id: recordId }}
        />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button aria-label="Record actions" size="icon-sm" variant="ghost">
              <MoreHorizontalIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={() => {
                void navigator.clipboard.writeText(recordId);
                toast.success('Record id copied');
              }}
            >
              <CopyIcon className="size-4" />
              Copy id
            </DropdownMenuItem>
            {canDelete && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-status-danger"
                  onClick={() => setIsDeleting(true)}
                >
                  <Trash2Icon className="size-4" />
                  Delete
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pb-6">
        <RecordFieldList
          canEdit={canUpdate}
          object={object}
          onCommit={(fieldName, value) =>
            updateRecord.mutate({
              objectName: object.namePlural,
              recordId,
              values: { [fieldName]: value },
            })
          }
          record={record}
        />

        {linkedRecords.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {linkedRecords.map((linked) => (
              <LinkedRecordCard
                key={linked.field.id}
                linked={linked}
                pageObjectName={object.namePlural}
              />
            ))}
          </div>
        )}

        {relations.map((relation) =>
          relation.isOwned ? (
            <RelatedRecordTable
              key={`${relation.object.id}-${relation.field.id}`}
              recordId={recordId}
              relation={relation}
            />
          ) : (
            <RelatedRecordList
              key={`${relation.object.id}-${relation.field.id}`}
              recordId={recordId}
              relation={relation}
            />
          ),
        )}

        <RecordActivityPanel object={object} recordId={recordId} />
      </div>

      <DeleteRecordsDialog
        objectLabel={object.labelSingular}
        objectName={object.namePlural}
        onDeleted={() =>
          void navigate({ to: '/$objectSlug', params: { objectSlug } })
        }
        onOpenChange={setIsDeleting}
        open={isDeleting}
        recordIds={[recordId]}
      />
    </div>
  );
};
