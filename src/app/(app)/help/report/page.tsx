import { ReportForm } from "./report-form";

export default async function ReportProblemPage({
  searchParams,
}: {
  searchParams: Promise<{ booking?: string; about?: string }>;
}) {
  const { booking, about } = await searchParams;
  return <ReportForm bookingId={booking ?? null} about={about === "email" ? "email" : null} />;
}
