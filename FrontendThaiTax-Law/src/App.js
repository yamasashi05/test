// React Router
import { createBrowserRouter, RouterProvider, Navigate } from "react-router-dom";

// Components
import NavbarMain from "./components/Navigation-Bar";
import Footer from "./components/Footer";

// Pages
import HomePage from "./Page/Home-page";
import NotFoundPage from "./Page/NotFoundPage";
import Articles from "./Page/Articles";
import Contact from "./Page/Contact";
import Event from "./Page/Event";
import ServicesPage from "./Page/Sevices";

// Archive Articles
import ArticleA1 from "./Page/Articles/a1";
import ArticleA2 from "./Page/Articles/a2";
import ArticleA3 from "./Page/Articles/a3";
import ArticleA4 from "./Page/Articles/a4";
import ArticleA5 from "./Page/Articles/a5";
import ArticleA6 from "./Page/Articles/a6";


// Router Configuration
const router = createBrowserRouter([
  // Home
  { path: "/", element: <Navigate to="/home" replace /> },
  { path: "/home", element: <HomePage /> },


  // Other Pages

  { path: "/*", element: <NotFoundPage /> },
  { path: "/articles", element: <Articles /> },
  { path: "/contact", element: <Contact /> },
  { path: "/events", element: <Event /> },
  { path: "/service", element: <ServicesPage /> },

  // Articles
  { path: "/articles/a1", element: <ArticleA1 /> },
  { path: "/articles/a2", element: <ArticleA2 /> },
  { path: "/articles/a3", element: <ArticleA3 /> },
  { path: "/articles/a4", element: <ArticleA4 /> },
  { path: "/articles/a5", element: <ArticleA5 /> },
  { path: "/articles/a6", element: <ArticleA6 /> },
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
