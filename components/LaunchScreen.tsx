import { ReportsMark } from "./ReportsMark";

export function LaunchScreen() {
  return (
    <main className="rq-launch">
      <div className="rq-launch-mark"><ReportsMark size={64} /></div>
      <span role="status" className="rq-launch-status">
        <span className="sr-only">Opening Reports</span>
        <svg aria-hidden="true" width="26" height="26" viewBox="0 0 30 30">
          {Array.from({ length: 12 }, (_, index) =>
            <path key={index} d="M15 2 V7" transform={"rotate(" + 30 * index + " 15 15)"}
              stroke="currentColor" strokeLinecap="round" strokeWidth="2.55"
              opacity={(index + 1) / 12} />)}
        </svg>
      </span>
    </main>
  );
}
