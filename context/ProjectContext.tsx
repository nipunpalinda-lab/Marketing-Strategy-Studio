
import React, { createContext, useState, useContext, useEffect, ReactNode } from 'react';
import { ProjectData } from '../types';

// Default empty project state
const defaultProject: ProjectData = {
  id: '',
  clientName: '',
  industry: '',
  contactName: '',
  contactRole: '',
  websiteUrl: '',
  linkedInUrl: '',
  status: 'TARGET',
  location: '',
  inquiryContext: '',
  companyLinkedIn: ''
};

export interface ProjectContextType {
  currentProject: ProjectData;
  setProjectData: (data: Partial<ProjectData>) => void;
  loadProject: (project: ProjectData) => void;
  saveProject: () => void;
  createNewProject: () => void;
  deleteProject: (id: string) => void;
  savedProjects: ProjectData[];
}

const ProjectContext = createContext<ProjectContextType | undefined>(undefined);

export const ProjectProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentProject, setCurrentProject] = useState<ProjectData>(defaultProject);
  const [savedProjects, setSavedProjects] = useState<ProjectData[]>([]);

  // Load from LocalStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem('promo_projects');
    if (stored) {
      try {
        setSavedProjects(JSON.parse(stored));
      } catch (e) {
        console.error("Failed to load projects", e);
      }
    }
    
    // Attempt to load current active project if saved separately
    const active = localStorage.getItem('promo_active_project');
    if (active) {
        try {
            setCurrentProject(JSON.parse(active));
        } catch(e) {}
    }
  }, []);

  // Auto-save active project to temp storage so refreshes don't lose data
  useEffect(() => {
      if(currentProject.clientName) {
          localStorage.setItem('promo_active_project', JSON.stringify(currentProject));
      }
  }, [currentProject]);

  const setProjectData = (data: Partial<ProjectData>) => {
    setCurrentProject(prev => ({ ...prev, ...data }));
  };

  const saveProject = () => {
    // If it's a new project (no ID), give it one
    const generateId = () => {
      // Fallback for environments where crypto is not available or insecure context
      if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID();
      }
      return Date.now().toString(36) + Math.random().toString(36).substring(2);
    };

    const projectToSave = {
      ...currentProject,
      id: currentProject.id || generateId()
    };

    const updatedList = savedProjects.some(p => p.id === projectToSave.id)
      ? savedProjects.map(p => p.id === projectToSave.id ? projectToSave : p)
      : [...savedProjects, projectToSave];

    setSavedProjects(updatedList);
    setCurrentProject(projectToSave);
    localStorage.setItem('promo_projects', JSON.stringify(updatedList));
    alert("Project saved successfully!");
  };

  const loadProject = (project: ProjectData) => {
    setCurrentProject(project);
  };

  const createNewProject = () => {
    setCurrentProject({ ...defaultProject, id: '' });
    localStorage.removeItem('promo_active_project');
  };

  const deleteProject = (id: string) => {
      const updatedList = savedProjects.filter(p => p.id !== id);
      setSavedProjects(updatedList);
      localStorage.setItem('promo_projects', JSON.stringify(updatedList));
      if (currentProject.id === id) {
          createNewProject();
      }
  };

  return (
    <ProjectContext.Provider value={{ 
      currentProject, 
      setProjectData, 
      loadProject, 
      saveProject, 
      createNewProject,
      deleteProject,
      savedProjects 
    }}>
      {children}
    </ProjectContext.Provider>
  );
};

// The Hook to use everywhere
export const useProject = () => {
  const context = useContext(ProjectContext);
  if (context === undefined) {
    throw new Error('useProject must be used within a ProjectProvider');
  }
  return context;
};

export default ProjectProvider;
