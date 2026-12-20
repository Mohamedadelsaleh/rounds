import { EmptyState } from '../../src/components/EmptyState';

export default function SitesScreen() {
  return (
    <EmptyState
      icon="business-outline"
      title="No sites yet"
      body="Sites you are assigned to will appear here, with the last inspection and how it scored."
    />
  );
}
