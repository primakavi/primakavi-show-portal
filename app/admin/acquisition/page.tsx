import AcquisitionPage from "./AcquisitionPage";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ round?: string }>;
}) {
  const { round } = await searchParams;
  return <AcquisitionPage initialRoundId={round || ""} />;
}
