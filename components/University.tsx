import Workspace from "./university/app/Workspace";
import { AccountBoundary } from "./AccountBoundary";
import "./university/app/university.css";

export function ExampleUniversity() {
  return <Workspace reports preview />;
}

export function University({ account }: { account: string }) {
  return (
    <AccountBoundary account={account}>
      <Workspace reports />
    </AccountBoundary>
  );
}
