import { AccountPage, type AccountParams } from "../../AccountPage";

export const metadata = { title: "Sign in · Reports" };

export default function Page(props: AccountParams) {
  return <AccountPage {...props} signup={false} />;
}
