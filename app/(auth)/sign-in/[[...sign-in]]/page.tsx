import { AccountPage, type AccountParams } from "../../AccountPage";

export default function Page(props: AccountParams) {
  return <AccountPage {...props} signup={false} />;
}
