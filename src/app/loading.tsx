import { Spinner } from "@/components/Spinner";

export default function GlobalLoading() {
  return (
    <div
      style={{
        minHeight: "70vh",
        display: "grid",
        placeItems: "center",
        padding: "120px 24px 80px",
      }}
    >
      <Spinner size="lg" />
    </div>
  );
}
