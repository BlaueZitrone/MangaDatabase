import { BrowserRouter, Routes, Route } from 'react-router-dom';
import './i18n';
import { MainLayout } from './layouts/MainLayout';

// Placeholder Pages
const Home = () => <div className="animate-fade-in"><h1 className="text-2xl mb-4">Home Page</h1><p className="text-muted">Will show manga grid here...</p></div>;
const MangaDetail = () => <div className="animate-fade-in"><h1 className="text-2xl mb-4">Manga Detail</h1></div>;
const AuthorDetail = () => <div className="animate-fade-in"><h1 className="text-2xl mb-4">Author Detail</h1></div>;
const AddEditManga = () => <div className="animate-fade-in"><h1 className="text-2xl mb-4">Add/Edit Manga Form</h1></div>;
const Settings = () => <div className="animate-fade-in"><h1 className="text-2xl mb-4">Settings</h1></div>;

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<MainLayout />}>
          <Route index element={<Home />} />
          <Route path="manga/:id" element={<MangaDetail />} />
          <Route path="manga/edit/:id" element={<AddEditManga />} />
          <Route path="add" element={<AddEditManga />} />
          <Route path="author/:id" element={<AuthorDetail />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
