import { Redirect } from "expo-router";


const index = () => {
  return (
      <Redirect href="/(onboarding)/welcome" />
  );
}

export default index
