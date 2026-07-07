import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import Fitness from './pages/Fitness';
import Nutrition from './pages/Nutrition';
import Quiz from './pages/Quiz';
import AiTutor from './pages/AiTutor';

function ProtectedRoute({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
  path="/fitness"
  element={
    <ProtectedRoute>
      <Fitness />
    </ProtectedRoute>
  }
/>
<Route
  path="/nutrition"
  element={
    <ProtectedRoute>
      <Nutrition />
    </ProtectedRoute>
  }
/>
<Route
  path="/quiz"
  element={
    <ProtectedRoute>
      <Quiz />
    </ProtectedRoute>
  }
/>
<Route
  path="/ai-tutor"
  element={
    <ProtectedRoute>
      <AiTutor />
    </ProtectedRoute>
  }
/>
      <Route path="/" element={<Navigate to="/login" />} />
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
