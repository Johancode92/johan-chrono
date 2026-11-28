import { Navigate, Outlet, type RouteObject } from 'react-router';
import { UpdateBanner } from './components/UpdateBanner';
import { HomeScreen } from './screens/HomeScreen';
import { libraryRoutes } from './screens/libraryRoutes';
import { runRoutes } from './screens/run/runRoutes';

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
      ...libraryRoutes,
      ...runRoutes,
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
];
