// React Router
import { createBrowserRouter, RouterProvider, Navigate } from "react-router-dom";

// Components
import NavbarMain from "./components/Navigation-Bar";
import Footer from "./components/Footer";
import ContactWidget from "./components/ContactWidget";

// Pages
import HomePage from "./Page/Home-page";
import NotFoundPage from "./Page/NotFoundPage";
import History from "./Page/History";
import Form from "./Page/Form";

// Career Pages
import ITSupport from "./Page/Career-page/IT-Support";
import DataEngineering from "./Page/Career-page/Data-Engineering";
import SoftwareDeveloper from "./Page/Career-page/Software-Developer";
import Accountant from "./Page/Career-page/Accountant";

// Router Configuration
const router = createBrowserRouter([
  // Home
  { path: "/", element: <Navigate to="/home" replace /> },
  { path: "/home", element: <HomePage /> },

  // Career Pages
  { path: "/careers/it-support", element: <ITSupport /> },
  { path: "/careers/data-engineering", element: <DataEngineering /> },
  { path: "/careers/software-developer", element: <SoftwareDeveloper /> },
  { path: "/careers/accountant", element: <Accountant /> },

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
      <ContactWidget />
    </div>
  );
}

export default App;
