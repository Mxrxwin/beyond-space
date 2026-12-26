// Rounded means from NASA Science, Solar System Temperatures.
// Giant planets use the atmospheric level near Earth's sea-level pressure.
export type Temperature = { celsius: number; level: 'surface' | 'atmosphere' }
export const temperatures: Partial<Record<string, Temperature>> = {
  mercury: { celsius: 167, level: 'surface' },
  venus: { celsius: 464, level: 'surface' },
  earth: { celsius: 15, level: 'surface' },
  mars: { celsius: -65, level: 'surface' },
  jupiter: { celsius: -110, level: 'atmosphere' },
  saturn: { celsius: -140, level: 'atmosphere' },
  uranus: { celsius: -195, level: 'atmosphere' },
  neptune: { celsius: -200, level: 'atmosphere' },
  pluto: { celsius: -225, level: 'surface' },
}
