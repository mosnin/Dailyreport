import { ReportBar, ExampleBar } from "./layout/ReportBar";
import { ReportsProvider } from "./ReportsProvider";
import { CommandPalette } from "./CommandPalette";
import Workspace from "./university/app/Workspace";
import { AccountBoundary } from "./AccountBoundary";
import "./university/app/university.css";
import "./university/app/library.css";
import "./university/app/study.css";

export function ExampleUniversity() {
  return <ExampleBar learning><Workspace reports preview /></ExampleBar>;
}

export function University({ account, token }: { account: string; token: string }) {
  return (
    <AccountBoundary account={account}>
      <ReportsProvider token={token} account={account}>
        <ReportBar learning><Workspace reports /></ReportBar>
        <CommandPalette />
      </ReportsProvider>
    </AccountBoundary>
  );
}
