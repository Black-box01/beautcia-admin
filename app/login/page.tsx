'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Lock, Mail, Eye, EyeOff } from 'lucide-react';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);

  const loginMutation = useMutation({
    mutationFn: async (credentials: { email: string; password: string }) => {
      const response = await apiClient.post('/auth/login', credentials);
      return response.data;
    },
    onSuccess: async (data) => {
      console.log('[Login] Response data:', data);
      const role = data.user.role?.toLowerCase() || '';
      if (!['admin', 'super_admin', 'marketer'].includes(role)) {
        setError('Access denied. Admin access required.');
        return;
      }
      console.log('[Login] Setting auth with user:', data.user);
      // Backend returns 'token', not 'access_token'
      setAuth(data.user, data.token || data.access_token);
      console.log('[Login] Auth set, waiting for persistence...');
      
      // Wait a bit for Zustand persist to save to localStorage
      await new Promise(resolve => setTimeout(resolve, 100));
      
      console.log('[Login] Redirecting to dashboard');
      const defaultRoute = role === 'marketer' ? '/dashboard/sites/main-website/content' : '/dashboard';
      router.push(defaultRoute);
    },
    onError: (error: unknown) => {
      if (
        error &&
        typeof error === 'object' &&
        'response' in error &&
        (error as { response?: { data?: { message?: string } } }).response?.data
          ?.message
      ) {
        setError(
          (error as { response?: { data?: { message?: string } } }).response
            ?.data?.message || 'Login failed. Please check your credentials.',
        );
        return;
      }
      setError('Login failed. Please check your credentials.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    loginMutation.mutate({ email, password });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#f8f9ff] to-[#e5eeff]">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-xl p-8 border border-[#d2c4b5]/30">
          <div className="text-center mb-8">
            <div className="flex justify-center mb-4">
              <div className="w-16 h-16 rounded-2xl flex items-center justify-center overflow-hidden shadow-lg bg-white p-1.5 border border-[#d2c4b5]/20">
                <img src="/logo.png" alt="Beautcia" className="w-full h-full object-contain" />
              </div>
            </div>
            <h1 className="text-3xl font-bold text-gray-900" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>Beautcia Admin</h1>
            <p className="text-gray-600 mt-2">Sign in to your admin account</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            <div className="relative">
              <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-[#B28B53]/60" />
              <Input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="pl-10 border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20"
              />
            </div>

            <div className="relative">
              <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-[#B28B53]/60" />
              <Input
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="pl-10 pr-10 border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-[#B28B53]/60 hover:text-[#B28B53] transition-colors"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>

            <Button
              type="submit"
              className="w-full bg-gradient-to-r from-[#B28B53] to-[#9A7540] hover:from-[#9A7540] hover:to-[#795825] text-white font-semibold border-0 shadow-lg shadow-[#B28B53]/20 transition-all duration-200 active:scale-95"
              disabled={loginMutation.isPending}
            >
              {loginMutation.isPending ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <div className="flex items-center gap-2 justify-center">
              <div className="h-px w-12 bg-[#d2c4b5]/50" />
              <span className="text-[10px] text-[#B28B53] uppercase tracking-widest font-semibold">Beautcia</span>
              <div className="h-px w-12 bg-[#d2c4b5]/50" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
