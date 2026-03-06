import { StyleSheet, Text, View } from 'react-native'
import { Redirect } from "expo-router";
import theme from '../constants/theme';


const index = () => {
  const MAIN_APP_ROUTE = '/home'
  return (
      <Redirect href={MAIN_APP_ROUTE} />
  );
}

export default index
