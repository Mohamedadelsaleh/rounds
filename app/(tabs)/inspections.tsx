import { EmptyState } from '../../src/components/EmptyState';

export default function InspectionsScreen() {
  return (
    <EmptyState
      icon="clipboard-outline"
      title="Nothing submitted yet"
      body="Finished inspections land here, newest first, with their score and their photos."
    />
  );
}
