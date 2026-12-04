
import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { CmsApiService } from '../../../../../services/cms-api-service.service';
import { ConfigService } from '../../../../../services/config.service';


interface Role {
  id: string;
  name: string;
}

interface MenuPermission {
  moduleName: string;
  route: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  children: MenuPermission[];
}

@Component({
  selector: 'app-role-wise-permission-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './role-wise-permission-modal.component.html'
})
export class RoleWisePermissionModalComponent implements OnInit {

  @Input() roleId = '';
  @Input() roleName = '';

  @Output() closed = new EventEmitter<void>();
  @Output() saved = new EventEmitter<void>();

  roles = signal<Role[]>([]);
  selectedRoleId = signal<string>('');

  modules = signal<MenuPermission[]>([]);
  search = signal('');

  isLoading = signal(false);
  isSaving = signal(false);

  expandedModules = signal<string[]>([]);

  filteredModules = computed(() => {
    const term = this.search().trim().toLowerCase();

    if (!term) {
      return this.modules();
    }

    return this.modules()
      .map(menu => {
        const parentMatches =
          menu.moduleName.toLowerCase().includes(term) ||
          menu.route.toLowerCase().includes(term);

        const matchingChildren = menu.children.filter(child =>
          child.moduleName.toLowerCase().includes(term) ||
          child.route.toLowerCase().includes(term)
        );

        return {
          ...menu,
          children: parentMatches ? menu.children : matchingChildren
        };
      })
      .filter(menu =>
        menu.moduleName.toLowerCase().includes(term) ||
        menu.route.toLowerCase().includes(term) ||
        menu.children.length > 0
      );
  });

  constructor(
    private api: CmsApiService,
    private configService: ConfigService,
    private toastr: ToastrService
  ) { }

  ngOnInit(): void {
    this.selectedRoleId.set(this.roleId);

    this.loadMenuConfiguration();

    if (this.roleId) {
      this.getRolePermissions(this.roleId);
    }
  }


  // Load menus from config.json
  loadMenuConfiguration(): void {
    const config: any = this.configService.get('menus');

    const menuList = Array.isArray(config)
      ? config
      : config?.menus ?? [];

    const mappedMenus: MenuPermission[] = menuList.map((menu: any) => ({
      moduleName: String(
        menu.name ?? menu.menuName ?? menu.MenuName ?? ''
      ),
      route: String(
        menu.routerlink ?? menu.UIrouterlink ?? menu.Routerlink ?? ''
      ),
      canView: false,
      canCreate: false,
      canEdit: false,
      canDelete: false,
      children: (
        menu.submenus ?? menu.SubMenus ?? []
      ).map((sub: any) => ({
        moduleName: String(
          sub.name ?? sub.menuName ?? sub.MenuName ?? ''
        ),
        route: String(
          sub.routerlink ?? sub.UIrouterlink ?? sub.Routerlink ?? ''
        ),
        canView: false,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        children: []
      }))
    }));

    this.modules.set(mappedMenus);
  }

  // Change role
  onRoleChange(roleId: string): void {
    this.selectedRoleId.set(roleId);
    this.expandedModules.set([]);
    this.resetAllPermissions();

    if (roleId) {
      this.getRolePermissions(roleId);
    }
  }

  // Clear current selections
  private resetAllPermissions(): void {
    this.modules.update(menus =>
      menus.map(menu => ({
        ...menu,
        canView: false,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        children: menu.children.map(child => ({
          ...child,
          canView: false,
          canCreate: false,
          canEdit: false,
          canDelete: false
        }))
      }))
    );
  }

  // Get saved role permissions
  getRolePermissions(roleId: string): void {
    this.isLoading.set(true);

    this.api.GetRequest(
      `RoleManagment/GetRolePermissions?roleId=${encodeURIComponent(roleId)}`
    )
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (res: any) => {
          const permissions = Array.isArray(res)
            ? res
            : res?.data ?? res?.result ?? [];

          this.modules.update(menus =>
            menus.map(menu => {
              const parentPermission = this.findPermission(
                permissions,
                menu.moduleName,
                menu.route
              );

              const children = menu.children.map(child => {
                const childPermission = this.findPermission(
                  permissions,
                  child.moduleName,
                  child.route
                );

                return {
                  ...child,
                  ...this.mapPermission(childPermission)
                };
              });

              const parentAccess = children.length > 0
                ? children.every(child => child.canView)
                : this.mapPermission(parentPermission).canView;

              return {
                ...menu,
                ...this.mapPermission(parentPermission),
                canView: parentAccess,
                children
              };
            })
          );
        },
        error: () => {
          this.toastr.error('Unable to load role permissions.');
        }
      });
  }

  private findPermission(
    permissions: any[],
    moduleName: string,
    route: string
  ): any {
    return permissions.find((item: any) => {
      const itemRoute = String(
        item.route ?? item.Route ?? item.routerlink ?? ''
      );

      const itemName = String(
        item.moduleName ?? item.ModuleName ?? item.name ?? ''
      );

      if (route && itemRoute) {
        return route.toLowerCase() === itemRoute.toLowerCase();
      }

      return moduleName.toLowerCase() === itemName.toLowerCase();
    });
  }

  private mapPermission(item: any): any {
    return {
      canView: Boolean(item?.canView ?? item?.CanView ?? false),
      canCreate: Boolean(item?.canCreate ?? item?.CanCreate ?? false),
      canEdit: Boolean(item?.canEdit ?? item?.CanEdit ?? false),
      canDelete: Boolean(item?.canDelete ?? item?.CanDelete ?? false)
    };
  }

  // Main menu selection
  toggleMainMenu(menu: MenuPermission, checked: boolean): void {
    this.modules.update(menus =>
      menus.map(item => {
        if (!this.isSameMenu(item, menu)) {
          return item;
        }

        return {
          ...item,
          canView: checked,
          canCreate: false,
          canEdit: false,
          canDelete: false,
          children: item.children.map(child => ({
            ...child,
            canView: checked,
            canCreate: false,
            canEdit: false,
            canDelete: false
          }))
        };
      })
    );
  }

  // Individual submenu selection
  toggleSubMenu(
    menu: MenuPermission,
    child: MenuPermission,
    checked: boolean
  ): void {
    this.modules.update(menus =>
      menus.map(item => {
        if (!this.isSameMenu(item, menu)) {
          return item;
        }

        const children = item.children.map(sub =>
          this.isSameMenu(sub, child)
            ? { ...sub, canView: checked }
            : sub
        );

        return {
          ...item,
          children,
          canView: children.length > 0
            ? children.every(sub => sub.canView)
            : item.canView
        };
      })
    );
  }

  private isSameMenu(a: MenuPermission, b: MenuPermission): boolean {
    if (a.route && b.route) {
      return a.route.toLowerCase() === b.route.toLowerCase();
    }

    return a.moduleName.toLowerCase() === b.moduleName.toLowerCase();
  }

  isMainMenuSelected(menu: MenuPermission): boolean {
    if (menu.children.length > 0) {
      return menu.children.every(child => child.canView);
    }

    return menu.canView;
  }

  // Select all menus
  selectAllPermissions(checked: boolean): void {
    this.modules.update(menus =>
      menus.map(menu => ({
        ...menu,
        canView: checked,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        children: menu.children.map(child => ({
          ...child,
          canView: checked,
          canCreate: false,
          canEdit: false,
          canDelete: false
        }))
      }))
    );
  }

  // Expand / collapse
  toggleExpand(menu: MenuPermission): void {
    const key = this.getMenuKey(menu);

    this.expandedModules.update(items =>
      items.includes(key)
        ? items.filter(item => item !== key)
        : [...items, key]
    );
  }

  isExpanded(menu: MenuPermission): boolean {
    return this.expandedModules().includes(this.getMenuKey(menu));
  }

  private getMenuKey(menu: MenuPermission): string {
    return menu.route || menu.moduleName;
  }

  getSelectedCount(): number {
    return this.modules().reduce((total, menu) => {
      const parentCount = menu.canView ? 1 : 0;
      const childCount = menu.children.filter(child => child.canView).length;

      return total + parentCount + childCount;
    }, 0);
  }

  getTotalCount(): number {
    return this.modules().reduce(
      (total, menu) => total + 1 + menu.children.length,
      0
    );
  }

  // Save permissions
  savePermissions(): void {
    const roleId = this.selectedRoleId();

    if (!roleId) {
      this.toastr.warning('Please select a role.');
      return;
    }

    const permissions: any[] = [];

    this.modules().forEach(menu => {
      permissions.push({
        moduleName: menu.moduleName,
        route: menu.route,
        canView: menu.canView,
        canCreate: false,
        canEdit: false,
        canDelete: false
      });

      menu.children.forEach(child => {
        permissions.push({
          moduleName: child.moduleName,
          route: child.route,
          canView: child.canView,
          canCreate: false,
          canEdit: false,
          canDelete: false
        });
      });
    });

    const model = {
      roleId,
      permissions
    };

    this.isSaving.set(true);

    this.api.PostRequest(
      'RoleManagment/SaveRolePermissions',
      model
    )
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: (res: any) => {
          if (res?.messageType === 'success') {
            this.toastr.success(
              res.messageDescription ?? 'Permissions saved successfully.'
            );

            this.saved.emit();
          } else {
            this.toastr.error(
              res?.messageDescription ?? 'Unable to save permissions.'
            );
          }
        },
        error: () => {
          this.toastr.error('Something went wrong while saving permissions.');
        }
      });
  }

  closeModal(): void {
    this.closed.emit();
  }
}
