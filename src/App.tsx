import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  SampleDataBadge,
  StatCard,
  Delta,
} from "@/ui";

/**
 * Placeholder that proves the starter runs and the theme is loaded.
 * TODO (you): replace it with the demo app in src/demo that wires the mock
 * repositories into the module.
 */
export function App() {
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-6">
      <h1 className="font-display text-3xl">Ramadan Control Center</h1>
      <SampleDataBadge />
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          label="Starter check"
          period="Today"
          value="OK"
          delta={<Delta value={1} suffix=" tool" />}
          note="If you can read this card in the Amal Admin look, the theme works."
        />
        <Card>
          <CardHeader>
            <CardTitle>Next step</CardTitle>
          </CardHeader>
          <CardContent>
            <Button>Read STRUCTURE.md</Button>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
