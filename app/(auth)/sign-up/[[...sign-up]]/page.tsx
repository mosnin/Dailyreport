import { AccountPage, type AccountParams } from "../../AccountPage";

export const metadata = { title: "Create your account · Reports" };

export default function Page(props: AccountParams) {
  return <AccountPage {...props} signup={true} />;
}
