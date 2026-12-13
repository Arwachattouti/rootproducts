import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, Home, RefreshCcw } from 'lucide-react';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false
  };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-paille flex items-center justify-center px-4">
          <div className="max-w-md w-full bg-white rounded-[2rem] p-10 shadow-2xl text-center border border-cacao/10">
            <div className="bg-red-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
              <AlertTriangle className="h-10 w-10 text-red-600" />
            </div>
            
            <h1 className="font-seasons text-3xl text-cacao mb-4">Oups ! Quelque chose s'est mal passé.</h1>
            <p className="text-gray-600 mb-8 font-seasons">
              Nous nous excusons pour ce désagrément. Nos artisans travaillent déjà à réparer le site.
            </p>
            
            <div className="flex flex-col gap-4">
              <button type="button"
                onClick={() => window.location.reload()}
                className="flex items-center justify-center gap-2 bg-cacao text-white py-4 rounded-xl font-seasons hover:bg-olive transition-colors"
              >
                <RefreshCcw className="h-5 w-5" />
                Actualiser la page
              </button>
              
              <a
                href="/"
                className="flex items-center justify-center gap-2 border border-cacao text-cacao py-4 rounded-xl font-seasons hover:bg-paille transition-colors"
              >
                <Home className="h-5 w-5" />
                Retour à l'accueil
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
