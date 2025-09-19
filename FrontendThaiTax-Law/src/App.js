// React Router
import { createBrowserRouter, RouterProvider, Navigate } from "react-router-dom";

// Components
import NavbarMain from "./components/Navigation-Bar";
import Footer from "./components/Footer";

// Pages
import HomePage from "./Page/Home-page";
import NotFoundPage from "./Page/NotFoundPage";
import Articles from "./Page/Articles";

// Archive Articles
import ArticleA1 from "./Page/Articles/a1";


// Router Configuration
const router = createBrowserRouter([
  // Home
  { path: "/", element: <Navigate to="/home" replace /> },
  { path: "/home", element: <HomePage /> },


  // Other Pages

  { path: "/*", element: <NotFoundPage /> },
  { path: "/articles", element: <Articles /> },

  // Articles
  { path: "/articles/a1", element: <ArticleA1 /> },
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
