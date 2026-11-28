import { Navigate, Outlet, type RouteObject } from 'react-router';
import { UpdateBanner } from './components/UpdateBanner';
import { HomeScreen } from './screens/HomeScreen';

function RootLayout() {
  return (
    <>
      <UpdateBanner />
      <Outlet />
    </>
  );
}

export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      { index: true, element: <HomeScreen /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
];
