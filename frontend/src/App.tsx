import MenuIcon from '@mui/icons-material/Menu'
import {
  AppBar,
  Box,
  Container,
  Divider,
  Drawer,
  FormControl,
  IconButton,
  InputLabel,
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  Select,
  Toolbar,
  Typography,
  useMediaQuery,
  useTheme,
  Button,
  Stack,
  Alert,
} from '@mui/material'
import { useState } from 'react'
import { Link as RouterLink, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { BranchProvider } from './context/BranchProvider'
import { useBranch } from './context/useBranch'
import { EnrollPage } from './pages/EnrollPage'
import { HomePage } from './pages/HomePage'
import { ReportsPage } from './pages/ReportsPage'
import { SetupPage } from './pages/SetupPage'
import { StudentDetailPage } from './pages/StudentDetailPage'
import { StudentsPage } from './pages/StudentsPage'
import { api } from './api/client'

const nav = [
  { to: '/', label: 'Home', end: true },
  { to: '/students', label: 'Students' },
  { to: '/enroll', label: 'Enroll' },
  { to: '/reports', label: 'Reports' },
  { to: '/setup', label: 'Setup' },
]

function BrandMark({ showText = true }: { showText?: boolean }) {
  return (
    <Box
      component={RouterLink}
      to="/"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 1,
        textDecoration: 'none',
        color: 'inherit',
        height: 40,
        flexShrink: 0,
        minWidth: 0,
      }}
    >
      <Box
        component="img"
        src="/logo.png"
        alt=""
        sx={{
          width: 32,
          height: 32,
          borderRadius: '6px',
          display: 'block',
          imageRendering: 'pixelated',
          flexShrink: 0,
        }}
      />
      {showText && (
        <Typography
          variant="h6"
          component="span"
          sx={{
            fontWeight: 800,
            fontSize: { xs: '1rem', sm: '1.125rem' },
            lineHeight: '40px',
            whiteSpace: 'nowrap',
          }}
        >
          Fee Ledger
        </Typography>
      )}
    </Box>
  )
}

function Shell() {
  const { branches, branchId, setBranchId, error, reloadBranches, loading } = useBranch()
  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('md'))
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const [seeding, setSeeding] = useState(false)

  async function seed() {
    setSeeding(true)
    try {
      await api.seedDemo(true)
      await reloadBranches()
    } finally {
      setSeeding(false)
      setOpen(false)
    }
  }

  return (
    <Box
      sx={{
        minHeight: '100dvh',
        bgcolor: 'background.default',
        overflowX: 'hidden',
      }}
    >
      <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: '1px solid #d9e2ec' }}>
        <Toolbar
          sx={{
            gap: { xs: 1, sm: 1.5 },
            minHeight: 56,
            px: { xs: 1.25, sm: 2 },
            alignItems: 'center',
          }}
        >
          {isMobile && (
            <IconButton edge="start" onClick={() => setOpen(true)} aria-label="Open menu" sx={{ ml: -0.5 }}>
              <MenuIcon />
            </IconButton>
          )}

          <BrandMark />

          {!isMobile && (
            <Stack direction="row" spacing={0.25} sx={{ alignItems: 'center', ml: 0.5 }}>
              {nav.map((item) => (
                <Button
                  key={item.to}
                  component={NavLink}
                  to={item.to}
                  end={item.end}
                  color="inherit"
                  sx={{
                    px: 1.25,
                    height: 40,
                    '&.active': { bgcolor: 'primary.main', color: 'primary.contrastText' },
                  }}
                >
                  {item.label}
                </Button>
              ))}
            </Stack>
          )}

          <Box sx={{ flexGrow: 1, minWidth: 8 }} />

          {!isMobile && (
            <Button variant="text" disabled={seeding} onClick={() => void seed()}>
              {seeding ? 'Loading…' : 'Demo'}
            </Button>
          )}

          <FormControl
            sx={{
              minWidth: { xs: 0, sm: 180 },
              width: { xs: 'min(46vw, 168px)', sm: 220 },
              flexShrink: 1,
            }}
          >
            <InputLabel id="branch-label">Branch</InputLabel>
            <Select
              labelId="branch-label"
              label="Branch"
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              displayEmpty
              renderValue={(v) => {
                const name = branches.find((b) => b.id === v)?.name
                if (name) return name
                return loading ? 'Loading…' : 'Select branch'
              }}
            >
              {loading && (
                <MenuItem disabled value="">
                  Loading branches…
                </MenuItem>
              )}
              {!loading && branches.length === 0 && (
                <MenuItem disabled value="">
                  No branches yet
                </MenuItem>
              )}
              {branches.map((b) => (
                <MenuItem key={b.id} value={b.id}>
                  {b.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Toolbar>
      </AppBar>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        slotProps={{ paper: { sx: { width: 'min(300px, 86vw)' } } }}
      >
        <Box sx={{ px: 2, py: 1.5 }}>
          <BrandMark />
        </Box>
        <Divider />
        <List sx={{ py: 1 }}>
          {nav.map((item) => (
            <ListItemButton
              key={item.to}
              component={NavLink}
              to={item.to}
              end={item.end}
              selected={
                item.end
                  ? location.pathname === item.to
                  : location.pathname.startsWith(item.to)
              }
              onClick={() => setOpen(false)}
            >
              <ListItemText primary={item.label} />
            </ListItemButton>
          ))}
        </List>
        <Divider />
        <Box sx={{ p: 2 }}>
          <Button fullWidth variant="outlined" disabled={seeding} onClick={() => void seed()}>
            {seeding ? 'Loading demo…' : 'Load demo data'}
          </Button>
        </Box>
      </Drawer>

      <Container
        maxWidth="lg"
        sx={{
          py: { xs: 1.5, sm: 2, md: 3 },
          px: { xs: 1.5, sm: 2 },
          pb: { xs: 3, md: 4 },
        }}
      >
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error} (API: {api.apiUrl})
          </Alert>
        )}
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/setup" element={<SetupPage />} />
          <Route path="/enroll" element={<EnrollPage />} />
          <Route path="/students" element={<StudentsPage />} />
          <Route path="/students/:studentId" element={<StudentDetailPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/collections" element={<Navigate to="/reports" replace />} />
          <Route path="/dues" element={<Navigate to="/reports" replace />} />
        </Routes>
      </Container>
    </Box>
  )
}

export default function App() {
  return (
    <BranchProvider>
      <Shell />
    </BranchProvider>
  )
}
