import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import type { Person } from "@newfront/domain";
import { ConfirmDialog } from "@newfront/ui/components/alert-dialog";
import { Avatar, AvatarFallback } from "@newfront/ui/components/avatar";
import { Button } from "@newfront/ui/components/button";
import { PeopleIcon, PlusIcon } from "@newfront/ui/components/icons";
import { Input } from "@newfront/ui/components/input";
import { EmptyState } from "@newfront/ui/components/presentation";
import { recordId } from "@newfront/data/records";
import {
  birthdayLabel,
  emailLink,
  initials,
  matchesPerson,
  phoneLink,
  usePeople,
  useSavePerson,
} from "@newfront/data/people";
import { QueryFailure } from "@/components/page-state";
import { ViewHeader } from "@/components/view-layout";
import { PeopleArt } from "@/components/illustrations";
import {
  ListLoading,
  PageHead,
  WellnessPage,
} from "@/features/wellness/shared";
import { PersonEditor } from "./person-editor";
import "./people.css";

export function PeoplePage({
  linked,
}: {
  /** The ID of a person to open. */
  linked?: string;
}) {
  const query = usePeople();
  if (query.data) return <People people={query.data} linked={linked} />;
  if (query.isError)
    return (
      <section aria-label="People">
        <ViewHeader title="People" />
        <QueryFailure
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      </section>
    );
  return <ListLoading title="People" />;
}

function People({ people, linked }: { people: Person[]; linked?: string }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<{
    id: string;
    person: Person | null;
  } | null>(() => {
    const person = people.find(({ id }) => id === linked);
    return person ? { id: person.id, person } : null;
  });
  const [deleting, setDeleting] = useState<Person | null>(null);
  function close() {
    setEditing(null);
    setDeleting(null);
    if (linked) void navigate({ to: "/people", replace: true });
  }
  const save = useSavePerson(close);
  function open(person: Person | null) {
    save.reset();
    setEditing({ id: person?.id ?? recordId(), person });
  }
  const query = search.trim();
  const shown = people.filter((person) => matchesPerson(person, query));
  return (
    <>
      {people.length ? (
        <WellnessPage title="People">
          <PageHead title="People">
            <Input
              className="people-search"
              type="search"
              aria-label="Search people"
              placeholder="Search people"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <Button size="sm" onClick={() => open(null)}>
              <PlusIcon size={14} />
              Add person
            </Button>
          </PageHead>
          {shown.length ? (
            <table className="people" aria-label="People">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Birthday</th>
                  <th scope="col">Phone</th>
                  <th scope="col">Email</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((person) => (
                  <PersonRow
                    key={person.id}
                    person={person}
                    onOpen={() => open(person)}
                  />
                ))}
              </tbody>
            </table>
          ) : (
            <EmptyState icon={<PeopleIcon size={24} />} title="No matches" />
          )}
        </WellnessPage>
      ) : (
        <section aria-label="People">
          <ViewHeader title="People" />
          <EmptyState
            art={<PeopleArt />}
            title="No people yet"
            description="Add someone’s birthday to get a reminder a week before."
            action={<Button onClick={() => open(null)}>Add person</Button>}
          />
        </section>
      )}
      {editing && (
        <PersonEditor
          key={editing.id}
          content={editing.person?.content ?? null}
          pending={save.pending}
          error={save.error}
          onClose={close}
          remove={
            editing.person
              ? {
                  label: "Delete",
                  run: () => {
                    save.reset();
                    setDeleting(editing.person);
                    setEditing(null);
                  },
                }
              : undefined
          }
          onSave={(content) => save.write(editing.id, editing.person, content)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={`Delete ${deleting.content.name}?`}
          description="This can’t be undone."
          confirmLabel="Delete"
          pending={save.pending}
          onClose={close}
          onConfirm={() => save.write(deleting.id, deleting, null)}
        >
          {save.error && (
            <p role="alert" className="tracker-error">
              {save.error}
            </p>
          )}
        </ConfirmDialog>
      )}
    </>
  );
}

function PersonRow({
  person: { content },
  onOpen,
}: {
  person: Person;
  onOpen: () => void;
}) {
  const { name, birthday, phone, email } = content;
  return (
    <tr>
      <th scope="row">
        <button type="button" onClick={onOpen}>
          <Avatar size="lg" aria-hidden="true">
            <AvatarFallback>{initials(name)}</AvatarFallback>
          </Avatar>
          <span>{name}</span>
        </button>
      </th>
      <td>{birthday && birthdayLabel(birthday)}</td>
      <td>{phone && <a href={phoneLink(phone)}>{phone}</a>}</td>
      <td>{email && <a href={emailLink(email)}>{email}</a>}</td>
    </tr>
  );
}
