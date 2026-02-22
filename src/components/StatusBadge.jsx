export default function StatusBadge({ status }) {
  const value = status || "UNKNOWN";
  const type = value.toUpperCase();

  let className = "status neutral";
  if (["ADMITTED", "APPROVED"].includes(type)) className = "status ok";
  else if (["PENDING_APPROVAL", "DISCHARGE_PENDING"].includes(type)) className = "status warn";
  else if (["DISCHARGED", "REJECTED"].includes(type)) className = "status bad";

  return <span className={className}>{value}</span>;
}
