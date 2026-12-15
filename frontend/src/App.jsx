import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import RafflesPage from './pages/RafflesPage';
import RaffleDetailPage from './pages/RaffleDetailPage';
import UsersPage from './pages/UsersPage';
import TicketsPage from './pages/TicketsPage';
import AdminDrawPage from './pages/AdminDrawPage';

export default function App() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<RafflesPage />} />
        <Route path="raffles/:id" element={<RaffleDetailPage />} />
        <Route path="tickets" element={<TicketsPage />} />
        <Route
          path="draw"
          element={
            <ProtectedRoute roles={['admin']}>
              <AdminDrawPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="users"
          element={
            <ProtectedRoute roles={['admin']}>
              <UsersPage />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to={user ? '/' : '/login'} replace />} />
    </Routes>
  );
}
