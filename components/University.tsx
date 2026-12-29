import { learnOrigin } from "@/lib/applied";
import { ExampleBar } from "./layout/ReportBar";
import Workspace from "./university/app/Workspace";
import "./university/app/university.css";
import "./university/app/library.css";
import "./university/app/study.css";

export function ExampleUniversity() {
  return <ExampleBar learning><Workspace preview /></ExampleBar>;
}

export function University() {
  return <Workspace learningOrigin={learnOrigin} />;
}
