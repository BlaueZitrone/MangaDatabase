import { BrowserRouter, Routes, Route } from 'react-router-dom';
import './i18n';
import { MainLayout } from './layouts/MainLayout';
import { SearchProvider } from './contexts/SearchContext';
import { Home } from './pages/Home';
import { MangaDetail } from './pages/MangaDetail';
import { MangaForm } from './pages/MangaForm';
import { AuthorDetail } from './pages/AuthorDetail';
import { Authors } from './pages/Authors';
import { AuthorForm } from './pages/AuthorForm';

// Placeholder Pages
const Settings = () => <div className="animate-fade-in"><h1 className="text-2xl mb-4">Settings</h1></div>;

function App() {
  return (
    <div className="flex">
    <SearchProvider>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<MainLayout />}>
          <Route index element={<Home />} />
          <Route path="manga/:id" element={<MangaDetail />} />
          <Route path="manga/edit/:id" element={<MangaForm />} />
          <Route path="add" element={<MangaForm />} />
          <Route path="author/:id" element={<AuthorDetail />} />
          <Route path="author/edit/:id" element={<AuthorForm />} />
          <Route path="author/add" element={<AuthorForm />} />
          <Route path="authors" element={<Authors />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
    </SearchProvider>
    </div>
  );
}

export default App;
