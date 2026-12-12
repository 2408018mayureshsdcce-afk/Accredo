import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { homeFor } from '../../config/portals';

// Keeps each role inside its own workspace; anyone else is sent to their own home page.
// (The API enforces the same rules, this just avoids showing screens that would only error.)
const RequireRole = ({ roles }) => {
  const { user } = useAuth();
  const role = user?.role?.name;
  if (!roles.includes(role)) return <Navigate to={homeFor(role)} replace />;
  return <Outlet />;
};

export default RequireRole;
