// React Router
import { createBrowserRouter, RouterProvider, Navigate } from "react-router-dom";

// Components
import NavbarMain from "./components/Navigation-Bar";
import Footer from "./components/Footer";

// Pages
import HomePage from "./Page/Home-page";
import NotFoundPage from "./Page/NotFoundPage";
import History from "./Page/History";
import Form from "./Page/Form";


// Router Configuration
const router = createBrowserRouter([
  // Home
  { path: "/", element: <Navigate to="/home" replace /> },
  { path: "/home", element: <HomePage /> },


  // Other Pages
  { path: "/form", element: <Form /> },
  { path: "/history", element: <History /> },
  { path: "/*", element: <NotFoundPage /> },
]);


// Main App Component
function App() {
  return (
    <div className="App">
      <header className="App-header">
        <NavbarMain />
        <RouterProvider router={router} />
      </header>
      <Footer />
    </div>
  );
}

export default App;
